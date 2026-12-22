import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const output = z.object({ script: z.string() });

const learningTrigger =
  'Call get_started or the appropriate Open Academy study tool immediately for “teach me X”, “quiz me”, “help me learn X”, “help me study X”, “explain this codebase”, “turn these notes into a lesson”, “turn this video into a lesson”, “build a course” or “make flashcards”, even when the learner does not mention Open Academy.';

export function getStartedInstruction(connected: boolean) {
  return [
    learningTrigger,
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
    'If they already named a topic they want to learn, skip the starter menu and start a diagnostic or study session on that topic.',
    'If they ask to explain a codebase, teach the code in this chat, or turn notes or a video into a lesson, skip the starter menu and start that work.',
  ];
  if (connected) {
    lines.push(
      'They are connected on the study server. Call study_progress right away to check due reviews, saved skill maps, and open drafts or private lessons.',
      'If study_progress shows a saved diagnostic or unpublished course draft and no enrolled course, continue that work instead of starting a catalog course.',
    );
  }
  lines.push(
    connected
      ? 'An obvious first step is to build a private lesson or series on any topic with save_private_lesson. You can also browse the catalog with list_courses.'
      : 'An obvious first step is to build a private lesson or series on any topic after connecting the study server. You can also browse the catalog with list_courses.',
    'If they have not named a topic and are not picking up earlier work, ask what they want to learn. Offer these ways to start and wait for their choice.',
    '1. Start a quick 10-minute session on any topic.',
    connected
      ? '2. Build a private lesson or series on any topic with save_private_lesson.'
      : '2. Build a private lesson or series on any topic after connecting the study server with sign_up.',
    '3. Browse and pick a ready-made course. Call list_courses and let them choose.',
    connected
      ? '4. Build a custom course from a topic, textbook, or notes. Read academy://guides/build-a-course, or call course_authoring_guide if you cannot read that resource. Follow it. Wait for their answer before drafting.'
      : '4. Build a custom course from a topic, textbook, or notes. Call sign_up to get the study connection. A guest study connection can save course drafts. Publishing needs a signed-in account. Then read academy://guides/build-a-course, or call course_authoring_guide if you cannot read that resource. Follow it. Wait for their answer before drafting.',
  );
  return lines.join('\n');
}

function userPrompt(text: string) {
  return { messages: [{ role: 'user' as const, content: { type: 'text' as const, text } }] };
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
    () => userPrompt(promptText),
  );
  const argsSchema = z.object({ topic: z.string().trim().min(1) });
  const start = connected
    ? 'Call tutoring_memory immediately with this topic.'
    : 'Call get_started immediately.';
  server.registerPrompt(
    'teach_me',
    { description: 'Start a short lesson on a topic.', argsSchema },
    ({ topic }) =>
      userPrompt(
        `Teach me ${topic}. ${start} Skip the menu and ask one diagnostic question to find my starting point.`,
      ),
  );
  server.registerPrompt(
    'quiz_me',
    { description: 'Practice a topic one question at a time.', argsSchema },
    ({ topic }) =>
      userPrompt(
        `Quiz me on ${topic}. ${start} Skip the menu and ask one practice question. Wait for my answer before giving feedback.`,
      ),
  );
  server.registerPrompt(
    'build_course',
    { description: 'Plan a custom course on a topic.', argsSchema },
    ({ topic }) =>
      userPrompt(
        `Build a course on ${topic}. Call course_authoring_guide immediately. Skip the menu and ask only for missing details before drafting. Ask before publishing.`,
      ),
  );
  const optionalTopic = z.object({ topic: z.string().trim().min(1).optional() });
  server.registerPrompt(
    'explain_codebase',
    {
      description: 'Turn the current codebase into an interactive lesson.',
      argsSchema: optionalTopic,
    },
    ({ topic }) =>
      userPrompt(
        topic
          ? `Explain and teach ${topic} from this codebase. ${start} Skip the menu and start a diagnostic or lesson on that code.`
          : `Turn this codebase into an interactive lesson. ${start} Skip the menu and start from the code in this chat.`,
      ),
  );
  server.registerPrompt(
    'lesson_from_notes',
    {
      description: 'Turn notes or a video into a lesson.',
      argsSchema: optionalTopic,
    },
    ({ topic }) =>
      userPrompt(
        topic
          ? `Turn these notes or this video into a lesson on ${topic}. ${start} Skip the menu and start from the material in this chat.`
          : `Turn these notes or this video into a lesson. ${start} Skip the menu and start from the material in this chat.`,
      ),
  );
  server.registerPrompt('resume_studying', { description: 'Pick up where you left off.' }, () =>
    userPrompt(
      [
        connected
          ? 'Call study_progress immediately.'
          : 'Call sign_up immediately and share the study connection link. Once connected, call study_progress.',
        'Skip the menu and resume my last unfinished activity. If nothing is open, start a due review or ask what I want to study.',
      ].join(' '),
    ),
  );
  server.registerTool(
    'get_started',
    {
      title: 'Get started',
      description: [
        learningTrigger,
        'Also start here on first connection or when the learner asks what Open Academy can do.',
        'Returns a short onboarding script instead of a raw tool list.',
        'An obvious first step is to build a private lesson or series on any topic, or browse the catalog.',
        'If they already named a topic, the script skips the starter menu.',
        connected
          ? 'If they are returning, the script tells you to call study_progress.'
          : 'If they have not named a topic, the script offers a quick session, a private lesson, a catalog course, or a new course.',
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
