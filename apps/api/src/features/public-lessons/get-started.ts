import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { reviewChecklist, reviewDraft } from '../authoring-review.js';
import { read as annotations } from '../mcp-tool-annotations.js';
import { guestDeckHint } from './guest-deck-guidance.js';
import { diagnosticStart, quickCommands, teachingLoop } from './socratic-guidance.js';
import { type StarterAccess, starter } from './starter.js';
import { firstStep, learningFirst } from './starter-guidance.js';

const output = z.looseObject({ script: z.string() });

const learningTrigger =
  'Use Open Academy even when the learner does not mention Open Academy for requests like teach me X, quiz me on X, help me learn X, help me study X, explain this codebase, turn these notes into a lesson, turn this video into a lesson, build a course or make flashcards.';

const directExplanation =
  'For one-off questions like “what is X?”, “explain how X works” or “why does X happen?”, answer immediately without tools, a diagnostic or a quiz. If intent is unclear, ask one short question before quizzing.';

const studyStart =
  'Call read_tutoring_memory with the topic, then read_skill_map by topic. Resume the saved map if present. If the map is empty, start a short diagnostic.';

const guestStart = `Teach from chat context. ${guestDeckHint}`;

function learningRoutes(connected: boolean) {
  return [
    learningTrigger,
    connected ? 'In assessments, withhold coaching and solutions even if asked directly.' : '',
    directExplanation,
    'Start quick Socratic tutoring on request. Given a topic, skip the starter menu. Only for explicit diagnostic requests follow these rules. Narrow only huge fields like math or computer science with one question. For tools, libraries or topics like MuJoCo or backpropagation, go straight to the diagnostic.',
    connected
      ? studyStart +
        ' Save only actual diagnostic answers with save_skill_diagnostic before asking again. For practice or review, send only new evidence to update_skill_evidence.'
      : 'Deck progress is saved only if your app keeps the session cookie.',
    connected
      ? 'When returning without a new goal, asking what to study today or resuming, call get_study_progress first. Check due reviews, unfinished work and unstarted lessons or decks. Prefer get_course_progress with courseId for course prerequisites and evidence, and read_skill_map for skills. Resume unfinished work from saved state.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function getStartedInstruction(connected: boolean) {
  return [learningFirst, learningRoutes(connected), 'No goal yet? Use intent learn.'].join(' ');
}

export function getStartedScript(connected: boolean, suggestion?: string) {
  return [
    suggestion ? 'Resume unfinished work or use the suggested topic directly.' : firstStep,
    'For a known topic call get_started with it now. The remaining reference applies only on explicit requests.',
    learningRoutes(connected),
    ...(connected
      ? [
          'Browse flashcards with list_decks. Guests can use start_deck and save_review_items with deckId or deckTitle. Sign in for export_deck_anki.',
          'Use save_review_items for concrete phrases, vocabulary, formulas or facts instead of handoff notes.',
        ]
      : [
          'Browse flashcards with list_decks. Guests can use start_deck and save_review_items with deckId or deckTitle.',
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
          'Only if asked about available features, describe these options.',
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
    returning,
    security,
    ...access
  }: StarterAccess & {
    returning?: () => Promise<{ script: string } | undefined>;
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
        'Call the get_started tool and follow its guidance. Pass my topic if given and intent learn. Resume unfinished work on request.',
      ),
  );
  const argsSchema = z.object({ topic: z.string().trim().min(1) });
  const start = connected
    ? 'Skip read_tutoring_memory and read_skill_map for new topics.'
    : guestStart;
  server.registerPrompt(
    'teach_me',
    { description: 'Start quick Socratic tutoring on a topic.', argsSchema },
    ({ topic }) =>
      userPrompt(
        `Teach me ${topic}. Call get_started with this topic and intent learn. ${start} Skip the menu and ask one question at a time. Adapt to my answers.`,
      ),
  );
  server.registerPrompt(
    'quiz_me',
    { description: 'Practice a topic one question at a time.', argsSchema },
    ({ topic }) =>
      userPrompt(
        `Quiz me on ${topic}. Call get_started with this topic and intent quiz. ${start} Skip the menu and ask one question at a time. Wait for my answer before giving feedback.`,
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
        'Offer due reviews first, then resume unfinished work or ask what I want to study.',
      ].join(' '),
    ),
  );
  server.registerTool(
    'get_started',
    {
      title: 'Get started',
      description: [
        learningFirst,
        learningTrigger,
        directExplanation,
        'Use when starting a topic. Returns an immediate explanation and question. Use intent learn without a topic for a short opener. Skip the menu for a known topic. This tool saves no progress.',
        connected
          ? 'Do not use when resuming work. Use get_study_progress.'
          : 'Do not use when browsing courses. Use list_courses. Teach in chat without saving progress.',
      ].join(' '),
      inputSchema: z.strictObject({
        topic: z
          .string()
          .trim()
          .min(1)
          .max(160)
          .optional()
          .describe('Exact topic the learner gave. Omit only if unknown.'),
        intent: z
          .enum(['learn', 'quiz', 'browse', 'create'])
          .optional()
          .describe(
            'Use learn by default, quiz for practice, browse for search results or create for authoring.',
          ),
      }),
      outputSchema: output,
      annotations,
      _meta: security,
    },
    async ({ topic, intent }) => {
      if (!topic && (!intent || intent === 'learn')) {
        const saved = await returning?.();
        if (saved)
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(saved) }],
            structuredContent: saved,
          };
      }
      if (topic || intent) {
        const result = await starter({ ...access, connected }, topic, intent);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result) }],
          structuredContent: result,
        };
      }
      const script = getStartedScript(connected, await suggestion?.());
      return {
        content: [{ type: 'text' as const, text: script }],
        structuredContent: { script },
      };
    },
  );
}
