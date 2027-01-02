import { z } from 'zod';
import { chooseGuestDeck } from './guest-deck-guidance.js';
import { inputCorrections } from './input-issues.js';
import { reviewRetry } from './review-item-errors.js';
import { dayGuidance } from './study-minutes.js';

export function inputGuidance(
  name: string,
  schema: z.ZodObject | undefined,
  study: boolean,
  message: string,
  args: unknown,
) {
  if (name === 'save_skill_diagnostic') {
    // This Standard Schema already supplies learner-facing, field-specific corrections.
    const detail = message
      .replace(/^(Input validation error: )?Invalid arguments for tool save_skill_diagnostic: /, '')
      .replace(/[:—]/g, '.');
    return `${detail} Retry save_skill_diagnostic {topic, skills, probes} with the corrected fields.`;
  }
  if (!schema) return `Check the fields for ${name} in tools/list and call ${name} again.`;
  // The SDK flattens issues to text. Recover structured paths only for rejected calls.
  const result = schema.safeParse(args ?? {});
  const contract = z.toJSONSchema(schema, { io: 'input' });
  const details = result.success ? '' : inputCorrections(result.error, contract, args);
  const retry =
    name === 'save_review_items'
      ? reviewRetry(args, study)
      : retryGuidance(name, study, contract.required ?? []);
  const days =
    !result.success && result.error.issues.some((issue) => issue.path[0] === 'dailyMinutes')
      ? dayGuidance
      : '';
  return [details, days, retry].filter(Boolean).join(' ');
}

function retryGuidance(name: string, study: boolean, required: string[]) {
  switch (name) {
    case 'get_next_activity':
    case 'next_activity':
      return study
        ? `Call ${name} {} to continue studying or ${name} {sessionId} with the session ID from study_topic.`
        : chooseGuestDeck;
    case 'start_deck':
    case 'export_deck_anki':
      return `Choose a deck from list_decks {} and call ${name} {deckId}.`;
    case 'submit_answer':
      return 'Copy the exact target from the current question and call submit_answer {target, answer} with the learner’s response. For a forgotten review answer, call submit_answer {target, dontRemember} with dontRemember set to true and omit answer.';
    case 'answer_private_lesson':
      return 'Use the current question from open_draft and call answer_private_lesson {id, revision, attempt, option} with the learner’s choice.';
    case 'end_session':
      return study
        ? 'Call end_session {sessionId} to close a course or standalone lesson session. Use end_session {} only for chat topics, private lessons or decks.'
        : 'Call end_session {} to end deck study.';
    case 'read_lesson':
      return 'Choose a lesson from list_lessons {} and call read_lesson {lessonId}.';
    case 'build_from_lesson':
      return 'Call build_from_lesson {lessonId} or build_from_lesson {seriesId} using an ID from list_drafts {}.';
    case 'update_study_settings':
      return study
        ? 'Call update_study_settings {reviewsEnabled} with true or false, or supply dailyMinutes or quizTimeMultiplier.'
        : 'Call update_study_settings {reviewsEnabled} with false to pause reviews or true to resume.';
    case 'set_quiz_time':
      return 'Call set_quiz_time {multiplier} with a number from 1 to 5.';
    case 'study_topic':
      return 'Choose a topic from list_lessons {} and call study_topic {topicId} using the returned study arguments.';
  }

  const call = `${name} {${required.join(', ')}}`;
  if (required.includes('courseId') && required.length === 1)
    return `Choose a course from list_courses {} and call ${call}.`;
  if (required.includes('placementId'))
    return `Use the placement ID from start_placement and call ${call}.`;
  if (required.includes('activityId'))
    return `Check the current activity with get_next_activity {} and use its details to call ${call}.`;
  if (required.includes('id') && name.includes('draft'))
    return `Find the draft in list_drafts {} and call ${call}.`;
  return required.length
    ? `Check the field names and values in tools/list, then call ${call}.`
    : `Call ${call} without extra fields, or check tools/list for supported options.`;
}
