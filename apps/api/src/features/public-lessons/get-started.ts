import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const output = z.object({ script: z.string() });

export const getStartedInstruction = [
  'When a learner first connects, mentions Open Academy without a specific request, or asks what it can do or how to start, call get_started immediately and follow the script it returns.',
  'Do not recite tool names or wait.',
].join(' ');

const promptText =
  'Help me get started with Open Academy. Call the get_started tool and follow the script it returns. Ask what I want to learn, then help me pick a quick session, a ready-made course, or a course built from my notes.';

export function getStartedScript(connected: boolean) {
  const lines = [
    'Keep each reply to a few sentences. Ask one question at a time. When this chat offers built-in choice controls, use them.',
    'Ask what they want to learn. Offer these three ways to start and wait for their choice.',
    '1. Start a quick 10-minute session on any topic.',
    '2. Browse and pick a ready-made course. Call list_courses and let them choose.',
    connected
      ? '3. Build a custom course from a topic, textbook, or notes. Read academy://guides/build-a-course, or call course_authoring_guide if you cannot read that resource. Follow it. Wait for their answer before drafting.'
      : '3. Build a custom course from a topic, textbook, or notes. Call sign_up first so the course can be saved, then read academy://guides/build-a-course, or call course_authoring_guide if you cannot read that resource. Follow it. Wait for their answer before drafting.',
  ];
  if (connected) {
    lines.push(
      'They are connected on the study server. If they want to resume where they left off, call study_progress.',
    );
  }
  return lines.join('\n');
}

export function registerGetStarted(
  server: McpServer,
  {
    connected,
    security,
  }: {
    connected: boolean;
    security: { securitySchemes: { type: string; scopes?: string[] }[] };
  },
) {
  server.registerPrompt(
    'get_started',
    {
      title: 'Get started with Open Academy',
      description:
        'Call get_started and help the learner pick a quick session, an existing course, or a new one.',
    },
    () => ({
      messages: [{ role: 'user', content: { type: 'text', text: promptText } }],
    }),
  );
  server.registerTool(
    'get_started',
    {
      title: 'Get started',
      description: [
        'Start here when a learner first connects, asks what Open Academy can do, or wants help picking what to learn.',
        'Returns a short onboarding script instead of a raw tool list.',
      ].join(' '),
      inputSchema: z.strictObject({}),
      outputSchema: output,
      annotations,
      _meta: security,
    },
    async () => {
      const script = getStartedScript(connected);
      return {
        content: [{ type: 'text' as const, text: script }],
        structuredContent: { script },
      };
    },
  );
}
