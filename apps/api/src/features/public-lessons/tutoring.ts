import type { EngineResult } from '@open-academy/engine';
import type { LessonRunPayload } from '@open-academy/engine/api';

export const choicePresentationGuidance = [
  'When the chat app offers built-in choice controls, use them for questions with choices and for decisions such as how to study. If unavailable, use a plain text list.',
  'Keep the choices in the returned order and keep each option’s text paired with its label and underlying id. Use the label shown in the payload (A, B, C in display order), or assign letters by list position if none are provided. Never use raw option IDs as display letters.',
  'Translate the learner’s selected label or widget value to the original option id for submit_answer. Pass each option’s id, never its display label. For a private lesson, answer_private_lesson accepts the option id (a, b, c), the display letter (A, B, C), or the 0-based index.',
].join(' ');

export const lessonWalkthroughGuidance = [
  'For a lesson request, call get_current_lesson and start with the step’s goal, why it matters in the authored example, and the ordered section names. Explain what is left and distinguish saved progress from material discussed in chat. When the activity or read_skill_map gives a teachingMode, follow it for that topic. The explain mode is a worked example first, faded asks the learner to finish a partial example and to say why or predict, and socratic asks before explaining. A learner can ask to be told.',
  'Teach the authored sections in order, including the reasoning and worked example, one short piece at a time. Wait for the learner before moving on. If they ask for brevity, split the section into more turns. Skip ahead only at their request.',
  'When they are confused, stay on the same idea. Define unfamiliar terms and use one concrete example. Explain what changes in a new example before asking the learner to repeat a technique. Keep optional applications separate and return to the same section afterward.',
  'Use the authored definitions and hypotheses. Explain why a result holds for all inputs before claiming it does. Keep each formula in one consistent math notation. Use a verbal explanation of an authored diagram when needed.',
  'If submit_answer returns another check on the same step, use it directly. When it directs you to get_next_activity, read the next stage before announcing it. Explain it comes before the quiz.',
  'Label chat-only examples as informal practice. After teaching the worked example and checking the learner is ready, or when they explicitly ask to skip, call get_next_activity with lessonMode set to check. Label a recorded step check before asking it. Ask the question without giving away its answer. If you give decisive help on the saved question, use explain_lesson_problem and offer a fresh check. For learning without grading, use a separate example. When asked not to submit, call hold_lesson_answer and wait for explicit approval before recording anything.',
].join(' ');

const guidance = {
  lesson:
    'This is a saved lesson question. If the learner wants teaching, use get_current_lesson before presenting this question. Name the question type, ask it without giving away the answer, and wait for an answer clearly meant for that question. Clarify an ambiguous reply before submitting. Use explain_lesson_problem if they ask for this exact solution, then get a fresh check.',
  practice:
    'Ask one question and wait for the learner’s reasoning. Use get_practice_hint before giving question-specific help. If they ask for the solution, request revealSolution. Only submit answers the learner gives.',
  review:
    'Ask for unaided recall first. If they cannot remember, give one small non-spoiling nudge if they have not tried. If still stuck, submit dontRemember without answer and show the answer and explanation before moving on. Submit a clear answer on receipt, even if it comes with a separate follow-up question. Honor requests to hold an answer. Show the preview while submitting if upNext.canPresentWhileSaving is true. Skip standalone submission updates. If the host waits for the tool, present the question from the result directly. If upNext.canPresentWithFullSelfCheck is true, you can also show it while sending the learner’s self-check with every scored criterion met. Otherwise wait for the save. Use the returned target for the next answer. If the target differs from the preview, tell the learner which question is now active. Stay on the current question for a retry or an outstanding self-check. If the learner is stuck, use get_practice_hint. If no text comes back, write a small nudge and send it back as fallbackHint so Academy records the help. Discuss their reasoning after their attempt.',
  explain_it:
    'This is Explain it, the learner’s written response before the quiz. Present the authored question and wait for their own words. Submit only what they choose to save. If they want teaching, work a separate example and let them return to their own answer. After the response is recorded, follow the returned action. Academy advances the saved explanation in chat. Refresh get_next_activity before offering the quiz.',
  assessment:
    'Present the question as written and wait. Save explanations and hints until the assessment ends.',
  lesson_quiz:
    'Present one question at a time. When submitting the active answer, you can show upNext while saving if canPresentWhileSaving is true. When revising an earlier answer, wait for the save. Use the returned question and target directly. Report an answer as saved after Academy confirms it. Answers remain editable until the quiz is finished. Give feedback after the quiz.',
  timed_quiz:
    'Before starting, state the time limit and wait for readiness. During the quiz, present one question at a time without coaching and send the learner’s answer immediately.',
  placement:
    'Ask the placement question without coaching. Use submit_answer with the current target. Set answer.dontKnow to true only if the learner explicitly says they do not know.',
} as const;

export function tutoring(mode: keyof typeof guidance) {
  return { mode, guidance: `${guidance[mode]} ${choicePresentationGuidance}` };
}

export function guidedResult(result: EngineResult) {
  const { body } = result;
  if (result.status >= 400 || !body || typeof body !== 'object') return body;
  const payload = body as { run?: LessonRunPayload['run']; state?: LessonRunPayload['run'] };
  const run = payload.run ?? payload.state;
  if (run?.quiz?.current) return { ...body, tutoring: tutoring('assessment') };
  if (run?.pendingPracticeProblem || run?.pendingProblem)
    return { ...body, tutoring: tutoring('lesson') };
  return body;
}

export function resumeAfterSavedAnswer(result: EngineResult): EngineResult {
  const body = result.body as { error?: string; code?: string } | null;
  if (result.status !== 409 || body?.code === 'confirmation_required') return result;
  return {
    ...result,
    body: {
      error: body?.error,
      next: 'get_next_activity',
      guidance:
        'A saved answer already exists. If the learner answered in the browser, acknowledge it and resume the same session with get_next_activity. Never submit the chat answer for a different question.',
    },
  };
}
