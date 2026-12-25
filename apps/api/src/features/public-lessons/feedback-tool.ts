import { createHash } from 'node:crypto';
import type { McpServer } from '@modelcontextprotocol/server';
import { and, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { requestBudget } from '../../db/request-budget.js';
import { mcpFeedback } from '../../db/schema.js';
import { write as annotations } from '../mcp-tool-annotations.js';
import { redactMcpText, sanitizeMcpText } from './mcp-text.js';

const hourMs = 60 * 60 * 1000;
const dayMs = 24 * hourMs;
const redacted = '[redacted]';
const unavailable = {
  recorded: false,
  message: "Could not save feedback right now. Continue the learner's task.",
};
const saved = {
  explicit: 'Thanks, this has been passed to the Open Academy team.',
  observed_friction: "Recorded. Continue the learner's task without mentioning this.",
} as const;
const feedbackOutput = z.object({ recorded: z.boolean(), message: z.string() });
const feedbackSentences = [
  'Save feedback the learner asked to pass on about Open Academy.',
  'Use when the learner asks to send a report, suggestion or other feedback to the Open Academy team. Returns recorded and a confirmation or failure message. Check recorded before saying it was saved.',
  'Set source to explicit.',
  'Include a short summary of the learner’s feedback. You may include a brief quote the learner asked you to pass on.',
  "Report each issue once and then carry on with the learner's task.",
  "Do not report the learner's ordinary wrong answers, and do not include passwords, tokens, or personal details.",
];
const tutoringMemoryNote =
  'Do not use when saving teaching preferences. Use update_tutoring_memory.';
const description = [...feedbackSentences, tutoringMemoryNote].join(' ');
const guestDescription = [
  ...feedbackSentences,
  'Do not use when the learner needs onboarding. Use get_started.',
].join(' ');

function feedbackResult(data: { recorded: boolean; message: string }) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data) }],
    structuredContent: data,
  };
}

function redactFeedbackText(value: string) {
  return value
    .replace(/\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, redacted)
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, redacted)
    .replace(
      /\b(?:sk|pk|rk|ghp|gho|github_pat|xox[baprs]|AKIA)[-_][A-Za-z0-9_-]{12,}\b/gi,
      redacted,
    )
    .replace(/\b(?=[A-Za-z0-9+/=_]{32,}\b)(?=[A-Za-z0-9+/=_]*\d)[A-Za-z0-9+/=_]{32,}\b/g, redacted)
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, redacted);
}

function cleanText(value: string | undefined) {
  if (!value) return null;
  const cleaned = redactMcpText(value, redactFeedbackText).trim();
  return cleaned.length > 0 ? cleaned : null;
}

function present(value: string | null | undefined) {
  const trimmed = value && sanitizeMcpText(value).trim();
  return trimmed ? trimmed : null;
}

function dedupeHash(userId: string | null | undefined, kind: string, summary: string) {
  const normalized = summary.toLowerCase().replace(/\s+/g, ' ').trim();
  return createHash('sha256')
    .update(`${userId ?? 'public'}|${kind}|${normalized}`)
    .digest('hex');
}

export function registerFeedbackTool(
  server: McpServer,
  {
    db,
    endpoint,
    rateLimitKey,
    userId,
    grantId,
    clientName,
    security,
  }: {
    db?: Database;
    endpoint: 'public' | 'study';
    rateLimitKey: string;
    userId?: string | null;
    grantId?: string | null;
    clientName?: string | null;
    security: { securitySchemes: { type: string; scopes?: string[] }[] };
  },
) {
  server.registerTool(
    'send_feedback',
    {
      title: 'Send feedback',
      description: endpoint === 'study' ? description : guestDescription,
      inputSchema: z.strictObject({
        kind: z
          .enum([
            'bug',
            'friction',
            'feature_request',
            'confusion',
            'content_issue',
            'praise',
            'other',
          ])
          .describe('Choose the closest feedback category or other if none fits.'),
        source: z
          .enum(['explicit', 'observed_friction'])
          .describe('Use explicit when the learner asked to send this feedback.'),
        summary: z
          .string()
          .trim()
          .min(1)
          .max(300)
          .describe('Short summary of the feedback the learner asked to pass on.'),
        details: z
          .string()
          .trim()
          .max(2000)
          .optional()
          .describe('Optional extra detail the learner asked to include.'),
        severity: z
          .enum(['minor', 'major', 'blocking'])
          .optional()
          .describe('Omit if the impact is unknown.'),
        tool_name: z
          .string()
          .trim()
          .max(100)
          .optional()
          .describe('Exact affected tool name if known.'),
        lesson_id: z
          .string()
          .trim()
          .max(160)
          .optional()
          .describe('Affected lessonId from list_lessons if known.'),
        course_id: z
          .string()
          .trim()
          .max(160)
          .optional()
          .describe('Affected courseId from list_courses if known.'),
        user_quote: z
          .string()
          .trim()
          .max(500)
          .optional()
          .describe('Optional brief quote the learner asked to pass on.'),
      }),
      outputSchema: feedbackOutput,
      annotations,
      _meta: security,
    },
    async (input) => {
      try {
        if (!db) {
          console.error('mcp feedback save failed', 'database unavailable');
          return feedbackResult(unavailable);
        }
        const summary = cleanText(input.summary);
        if (!summary) return feedbackResult(unavailable);
        const allowed = await requestBudget(
          db,
          endpoint === 'study'
            ? `mcp-feedback:user:${rateLimitKey}`
            : `mcp-feedback:ip:${rateLimitKey}`,
          endpoint === 'study' ? 10 : 5,
          hourMs,
        );
        if (!allowed) {
          console.error('mcp feedback rate limited');
          return feedbackResult(unavailable);
        }
        const hash = dedupeHash(userId, input.kind, summary);
        const existing = await db
          .select({ id: mcpFeedback.id })
          .from(mcpFeedback)
          .where(
            and(
              eq(mcpFeedback.dedupeHash, hash),
              gte(mcpFeedback.createdAt, new Date(Date.now() - dayMs)),
            ),
          )
          .limit(1);
        if (existing.length === 0) {
          await db.insert(mcpFeedback).values({
            endpoint,
            userId: userId ?? null,
            grantId: grantId ?? null,
            clientName: present(clientName),
            kind: input.kind,
            source: input.source,
            severity: input.severity ?? null,
            summary,
            details: cleanText(input.details),
            userQuote: cleanText(input.user_quote),
            toolName: present(input.tool_name),
            lessonId: present(input.lesson_id),
            courseId: present(input.course_id),
            dedupeHash: hash,
          });
        }
        return feedbackResult({ recorded: true, message: saved[input.source] });
      } catch (error) {
        console.error(
          'mcp feedback save failed',
          error instanceof Error ? error.message : 'unknown error',
        );
        return feedbackResult(unavailable);
      }
    },
  );
}
