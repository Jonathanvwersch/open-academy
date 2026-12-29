import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineLearner, EngineResult } from '@open-academy/engine';
import { onScreenOptions, optionText, screenChoices } from '@open-academy/engine/api';
import { z } from 'zod';
import { withAppUi } from '../mcp-apps/resources.js';
import type { read } from '../mcp-tool-annotations.js';
import { deckTrial, withReviewFields } from '../review-output.js';
import { deckOutputs } from './decks.js';
import { activityOutputs } from './outputs/activities.js';
import { assessmentOutputs } from './outputs/assessments.js';
import { courseworkOutputs } from './outputs/coursework.js';
import { lessonOutputs } from './outputs/lessons.js';
import { progressOutputs } from './outputs/progress.js';
import { skillOutputs } from './outputs/skills.js';
import type { StudyAccess } from './study-activity.js';
import { topicOutput } from './topic-search.js';
import { cardReply, chatChoices, guidedResult } from './tutoring.js';

const outputs = {
  ...deckOutputs,
  list_decks: z.union([topicOutput, deckOutputs.list_decks]),
  save_review_items: z.object({
    deckId: z.string().optional(),
    saved: z.number(),
    dueAt: z.string(),
  }),
  start_quiz: z.union([lessonOutputs.start_lesson_quiz, assessmentOutputs.start_timed_quiz]),
  get_quiz_status: z.union([lessonOutputs.start_lesson_quiz, assessmentOutputs.timed_quiz_status]),
  finish_quiz: z.union([lessonOutputs.finish_lesson_quiz, assessmentOutputs.finish_timed_quiz]),
  review_quiz: z.union([lessonOutputs.review_lesson_quiz, assessmentOutputs.review_timed_quiz]),
  ...activityOutputs,
  ...assessmentOutputs,
  ...courseworkOutputs,
  ...lessonOutputs,
  ...progressOutputs,
  ...skillOutputs,
};

function hasOptionId(option: unknown): option is { id: string } {
  return Boolean(
    option && typeof option === 'object' && 'id' in option && typeof option.id === 'string',
  );
}

export function labeledChoices(value: unknown[], exerciseId: string) {
  if (value.every(hasOptionId)) return screenChoices(value, exerciseId);
  return onScreenOptions(value, exerciseId).map((option, index) => ({
    ...(option && typeof option === 'object'
      ? option
      : { text: typeof option === 'string' ? optionText(option) : option }),
    label: String.fromCharCode(65 + index),
  }));
}

function toolResult(result: EngineResult) {
  // Store records can contain the anonymous browser credential as userId. Return learner-facing data only.
  const json = JSON.stringify(guidedResult(result), function (key, value) {
    if (key === 'userId' || key === 'learnerId') return undefined;
    if (
      (key === 'options' || key === 'fix_options') &&
      Array.isArray(value) &&
      this.id &&
      this.prompt
    )
      return labeledChoices(value, String(this.id));
    return value;
  });
  return {
    content: [{ type: 'text' as const, text: json ?? 'null' }],
    ...(result.status >= 400
      ? { isError: true }
      : { structuredContent: { data: JSON.parse(json ?? 'null') } }),
  };
}

export function studyTool(server: McpServer, access: StudyAccess) {
  return function tool<T extends z.ZodObject>(
    name: keyof typeof outputs,
    title: string,
    description: string,
    schema: T,
    annotations: typeof read,
    run: (learner: EngineLearner, args: z.output<T>) => Promise<EngineResult>,
  ) {
    const meta = {
      ...(name === 'get_review_status' ? { ui: { visibility: ['model', 'app'] } } : {}),
      securitySchemes: [{ type: 'oauth2', scopes: ['study'] }],
    };
    const resourceUri =
      name === 'start_quiz' || name === 'start_lesson_quiz'
        ? 'ui://open-academy/quiz.html'
        : name === 'get_next_activity' || name === 'submit_answer'
          ? 'ui://open-academy/review.html'
          : name === 'get_study_progress'
            ? 'ui://open-academy/progress.html'
            : undefined;
    if (resourceUri) {
      const fallback =
        name === 'get_study_progress'
          ? 'If the card omits the requested stats or is absent, summarize the requested progress and next step.'
          : chatChoices;
      description = `${description} ${cardReply} ${fallback}`;
    }
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: schema as z.ZodObject,
        outputSchema: z.object({
          data: [
            'save_skill_diagnostic',
            'update_skill_evidence',
            'submit_answer',
            'finish_quiz',
            'finish_lesson_quiz',
            'advance_activity',
            'get_study_progress',
            'get_next_activity',
            'study_topic',
            'end_session',
          ].includes(name)
            ? withReviewFields(outputs[name])
            : outputs[name],
        }) as z.ZodObject,
        annotations,
        _meta: resourceUri ? withAppUi(meta, resourceUri) : meta,
      },
      async (args) => {
        try {
          const result = await run(access.learner(), args as z.output<T>);
          const response = toolResult(
            access.reviews ? await access.reviews.finish(name, args, result) : result,
          );
          response.content.push(...deckTrial(name, result));
          return response;
        } catch {
          console.error('Academy study tool unavailable', name);
          return {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text: 'Academy could not load the saved study state. Reopen the current activity before submitting again.',
              },
            ],
          };
        }
      },
    );
  };
}
