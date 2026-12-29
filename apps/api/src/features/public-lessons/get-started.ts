import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { reviewChecklist, reviewDraft } from '../authoring-review.js';
import { read as annotations } from '../mcp-tool-annotations.js';
import { diagnosticStart, quickCommands, teachingLoop } from './socratic-guidance.js';

const output = z.object({ script: z.string() });

const learningTrigger =
  'Use Open Academy even when the learner does not mention Open Academy for requests like teach me X, quiz me on X, help me learn X, help me study X, explain this codebase, turn these notes into a lesson, turn this video into a lesson, build a course or make flashcards.';

const directExplanation =
  'For one-off questions like “what is X?”, “explain how X works” or “why does X happen?”, answer immediately without tools, a diagnostic or a quiz. If intent is unclear, ask one short question before quizzing.';

const studyStart =
  'Call read_tutoring_memory with the topic, then read_skill_map by topic. Resume the saved map if present. If the map is empty, start a short diagnostic.';

const guestStart =
  'Teach in chat using what the learner has shared. Only deck progress is saved here.';

function learningRoutes(connected: boolean) {
  return [
    learningTrigger,
    connected ? 'In assessments, withhold coaching and solutions even if asked directly.' : '',
    directExplanation,
    'Search topics with list_lessons. Start quick Socratic tutoring on request or if nothing matches. Given a topic, skip the starter menu. Narrow only huge fields like math or computer science with one question. For tools, libraries or topics like MuJoCo or backpropagation, go straight to the diagnostic.',
    connected
      ? studyStart +
        ' Save only actual diagnostic answers with save_skill_diagnostic before asking again. For practice or review, send only new evidence to update_skill_evidence.'
      : guestStart,
    connected
      ? 'When returning without a new goal, asking what to study today or resuming, call get_study_progress first. Check due reviews and open drafts or private lessons. Prefer get_course_progress with courseId for course prerequisites and evidence, and read_skill_map for skills. Resume unfinished work from saved state.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function getStartedInstruction(connected: boolean) {
  return [
    learningRoutes(connected),
    'On first connection without a goal or for onboarding, call get_started immediately. Omit tool names.',
  ].join(' ');
}

export function getStartedScript(connected: boolean, suggestion?: string) {
  return [
    learningRoutes(connected),
    ...(connected
      ? [
          'Browse flashcards with list_decks. Guests can use start_deck and save_review_items with deckId or deckTitle. Sign in for export_deck_anki.',
          'Use save_review_items for concrete phrases, vocabulary, formulas or facts instead of handoff notes.',
        ]
      : [
          'Browse flashcards with list_decks. Guests can use start_deck and save_review_items with deckId or deckTitle. Keep cookies enabled or use a guest study connection. Sign in to keep progress across devices.',
        ]),
    reviewDraft,
    reviewChecklist,
    diagnosticStart,
    'Show the initial map and let the learner change the proposed starting skill. Use built-in choice controls when available.',
    teachingLoop,
    quickCommands,
    'If they ask you to explain a codebase, teach from the code in chat. If they ask you to turn notes or a video into a lesson, use the supplied material.',
    ...(suggestion
      ? [`Only if they have neither a goal nor unfinished work, use this suggestion. ${suggestion}`]
      : [
          'Only if they have neither a goal nor unfinished work, ask what they want to learn and offer two ways to start.',
          '1. Try a quick 10-minute tutoring session on any subject.',
          '2. Create or study courses and lessons. Browse with list_courses. The study connection supports reviews, timed quizzes and placement tests.',
        ]),
    connected
      ? 'Use save_private_lesson for a requested private lesson or series. For a custom course, call read_course_authoring_guide and ask for missing details before drafting.'
      : 'Use read_course_authoring_guide to plan a course. Call sign_up to get the study connection for saved lessons or courses. A guest study connection can save course drafts. Publishing requires sign-in.',
  ].join('\n');
}

function userPrompt(text: string) {
  return { messages: [{ role: 'user' as const, content: { type: 'text' as const, text } }] };
}

export function registerGetStarted(
  server: McpServer,
  {
    connected,
    suggestion,
    security,
  }: {
    connected: boolean;
    suggestion?: () => Promise<string | undefined>;
    security: { securitySchemes: { type: string; scopes?: string[] }[] };
  },
) {
  server.registerPrompt(
    'get_started',
    {
      title: 'Get started with Open Academy',
      description:
        'Start quick Socratic tutoring, create or study courses and lessons, or resume saved work.',
    },
    () =>
      userPrompt(
        'Call the get_started tool and follow its guidance. Use my topic if given. Help me resume unfinished work or choose between quick tutoring and creating or studying courses and lessons.',
      ),
  );
  const argsSchema = z.object({ topic: z.string().trim().min(1) });
  const start = connected ? studyStart : guestStart;
  server.registerPrompt(
    'teach_me',
    { description: 'Start quick Socratic tutoring on a topic.', argsSchema },
    ({ topic }) =>
      userPrompt(
        `Teach me ${topic}. ${start} Skip the menu and ask one question at a time. Adapt to my answers.`,
      ),
  );
  server.registerPrompt(
    'quiz_me',
    { description: 'Practice a topic one question at a time.', argsSchema },
    ({ topic }) =>
      userPrompt(
        `Quiz me on ${topic}. ${start} Skip the menu and ask one question at a time. Wait for my answer before giving feedback.`,
      ),
  );
  server.registerPrompt(
    'build_course',
    { description: 'Plan a custom course on a topic.', argsSchema },
    ({ topic }) =>
      userPrompt(
        `Build a course on ${topic}. ${connected ? 'Call read_course_authoring_guide.' : 'Call read_course_authoring_guide and use sign_up to connect for drafting.'} Skip the menu and ask only for missing details before drafting. Ask before publishing.`,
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
          ? `Explain and teach ${topic} from this codebase. ${start} Skip the menu and teach from that code.`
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
        `Turn these notes or this video into a lesson${topic ? ` on ${topic}` : ''}. Skip the menu and use the material in this chat. ${connected ? 'Ask before saving. Use save_private_lesson only if I agree.' : guestStart}`,
      ),
  );
  server.registerPrompt('resume_studying', { description: 'Pick up where you left off.' }, () =>
    userPrompt(
      [
        connected
          ? 'Call get_study_progress immediately. Use get_course_progress for course details and read_skill_map for saved skills.'
          : 'Call sign_up immediately and share the study connection link. Once connected, check my progress.',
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
        directExplanation,
        'Use when the learner needs general onboarding. Returns a script for quick Socratic tutoring or creating and studying courses and lessons. Skip the menu for a known topic. This tool saves no progress.',
        connected
          ? 'Do not use when resuming work. Use get_study_progress.'
          : 'Do not use when browsing courses. Use list_courses. Teach in chat without saving progress.',
      ].join(' '),
      inputSchema: z.strictObject({}),
      outputSchema: output,
      annotations,
      _meta: security,
    },
    async () => {
      const script = getStartedScript(connected, await suggestion?.());
      return {
        content: [{ type: 'text' as const, text: script }],
        structuredContent: { script },
      };
    },
  );
}
