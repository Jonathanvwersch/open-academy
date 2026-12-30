import { z } from 'zod';
import { chooseGuestDeck } from './guest-deck-guidance.js';

// Keep corrections specific to the failed fields without echoing SDK prose or submitted values.
function reviewItemGuidance(message: string, study: boolean) {
  const retry = study
    ? 'Call save_review_items {items} with one to ten prompt and answer pairs.'
    : 'Call save_review_items {deckId, items} for a started deck or save_review_items {deckTitle, items} for a custom deck. Include one to ten prompt and answer pairs.';
  const hints = [];
  if (message.includes('diagnosticId') || message.includes('skillId'))
    hints.push(
      'For each card with a skillId, include the matching diagnosticId from save_skill_diagnostic.',
    );
  if (message.includes('cloze card')) hints.push('Use exactly one ___ blank for a cloze card.');
  if (message.includes('sentence of 4 to 12 words'))
    hints.push('Use a complete sentence of 4 to 12 words on one line.');
  return [...hints, retry].join(' ');
}

export function inputGuidance(
  name: string,
  schema: z.ZodObject | undefined,
  study: boolean,
  message: string,
) {
  switch (name) {
    case 'save_skill_diagnostic': {
      // This Standard Schema already supplies learner-facing, field-specific corrections.
      const detail = message
        .replace(
          /^(Input validation error: )?Invalid arguments for tool save_skill_diagnostic: /,
          '',
        )
        .replace(/[:—]/g, '.');
      return `${detail} Retry save_skill_diagnostic {topic, skills, probes} with the corrected fields.`;
    }
    case 'get_next_activity':
    case 'next_activity':
      return study
        ? `Call ${name} {} to continue studying or ${name} {sessionId} with the session ID from study_topic.`
        : chooseGuestDeck;
    case 'start_deck':
    case 'export_deck_anki':
      return `Choose a deck from list_decks {} and call ${name} {deckId}.`;
    case 'submit_answer':
      return 'Copy the exact target from the current question and call submit_answer {target, answer} with the learner’s response.';
    case 'save_review_items':
      return reviewItemGuidance(message, study);
    case 'save_private_lesson':
      if (message.includes('option index'))
        return 'Set correctIndex to an option index starting at zero, then call save_private_lesson {lesson}.';
      break;
    case 'update_skill_evidence':
      if (message.includes('kebab-case'))
        return 'Use lowercase kebab-case for skillIds, then call update_skill_evidence {diagnosticId, probes}.';
      break;
    case 'answer_private_lesson':
      return 'Use the current question from open_draft and call answer_private_lesson {id, revision, attempt, option} with the learner’s choice.';
    case 'end_session':
      return study
        ? 'Call end_session {sessionId} with the intended session ID. Only omit sessionId to end the active session.'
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

  // Use the registered input contract, including for hidden tools and historical aliases.
  if (!schema) return `Check the fields for ${name} in tools/list and call ${name} again.`;
  const { required = [] } = z.toJSONSchema(schema, { io: 'input' });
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
