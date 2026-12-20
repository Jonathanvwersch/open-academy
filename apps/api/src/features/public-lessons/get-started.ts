import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const output = z.object({ script: z.string() });

export function getStartedInstruction(connected: boolean) {
  return [
    'When a learner first connects, mentions Open Academy without a specific request, or asks what it can do or how to start, call get_started immediately and follow the script it returns.',
    'If they already named a topic, skip any starter menu and begin the diagnostic or study session.',
    connected
      ? 'If they are returning or already connected, call study_progress to check due reviews, saved skill maps, and open drafts or private lessons.'
      : '',
    'Do not recite tool names or wait.',
  ]
    .filter(Boolean)
    .join(' ');
}

const promptText =
  'Help me get started with Open Academy. Call the get_started tool and follow the script it returns. If I already named a topic, start there. If I am returning, check study progress first. Otherwise ask what I want to learn.';

export function getStartedScript(connected: boolean) {
  const lines = [
    'Keep each reply to a few sentences. Ask one question at a time. When this chat offers built-in choice controls, use them.',
    'If they already named a topic they want to learn, skip the three-choice menu and start a diagnostic or study session on that topic.',
  ];
  if (connected) {
    lines.push(
      'They are connected on the study server. Call study_progress right away to check due reviews, saved skill maps, and open drafts or private lessons.',
    );
  }
  lines.push(
    'If they have not named a topic and are not picking up earlier work, ask what they want to learn. Offer these three ways to start and wait for their choice.',
    '1. Start a quick 10-minute session on any topic.',
    '2. Browse and pick a ready-made course. Call list_courses and let them choose.',
    connected
      ? '3. Build a custom course from a topic, textbook, or notes. Read academy://guides/build-a-course, or call course_authoring_guide if you cannot read that resource. Follow it. Wait for their answer before drafting.'
      : '3. Build a custom course from a topic, textbook, or notes. Call sign_up to get the study connection. A guest study connection can save course drafts. Publishing needs a signed-in account. Then read academy://guides/build-a-course, or call course_authoring_guide if you cannot read that resource. Follow it. Wait for their answer before drafting.',
  );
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
        'Call get_started and help the learner start a topic, resume saved work, or pick a quick session, course, or new course.',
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
        'If they already named a topic, the script skips the starter menu.',
        connected
          ? 'If they are returning, the script tells you to call study_progress.'
          : 'If they have not named a topic, the script offers a quick session, a course, or a new course.',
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
