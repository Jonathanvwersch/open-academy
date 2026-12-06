import type { EngineResult } from '@open-academy/engine';
import type { LessonRunPayload } from '@open-academy/engine/api';

export const lessonWalkthroughGuidance = [
  'For a lesson request, call current_lesson and start with the step’s goal, why it matters in the authored example, and the ordered section names. Explain what is left and distinguish saved progress from material discussed in chat.',
  'Teach the authored sections in order, including the reasoning and worked example, one short piece at a time. Wait for the learner before moving on. If they ask for brevity, split the section into more turns. Skip ahead only at their request.',
  'When they are confused, stay on the same idea. Define unfamiliar terms and use one concrete example. Explain what changes in a new example before asking the learner to repeat a technique. Keep optional applications separate and return to the same section afterward.',
  'Use the authored definitions and hypotheses. Explain why a result holds for all inputs before claiming it does. Keep each formula in one consistent math notation. Use a verbal explanation of an authored diagram when needed.',
  'Label chat-only examples as informal practice. After the walkthrough or when the learner explicitly asks to skip to questions, call next_activity. Label a recorded step check before asking it. Ask the question without giving away its answer. When they ask for the current question’s solution, use explain_lesson_problem, then continue with a fresh check.',
].join(' ');

const guidance = {
  lesson:
    'This is a saved lesson question. If the learner wants teaching, use current_lesson before presenting this question. Name the question type, ask it without giving away the answer, and wait for an answer clearly meant for that question. Clarify an ambiguous reply before submitting. Use explain_lesson_problem if they ask for this exact solution, then get a fresh check.',
  practice:
    'Ask one question and wait for the learner’s reasoning. Use get_practice_hint before giving question-specific help. If they ask for the solution, request revealSolution. Only submit answers the learner gives.',
  review:
    'Ask for unaided recall first. If the learner says they are stuck, use get_practice_hint so Academy records the help. Discuss their reasoning after their attempt.',
  assessment:
    'Present the question as written and wait. Save explanations and hints until the assessment ends.',
  timed_quiz:
    'Before starting, state the time limit and wait for readiness. During the quiz, present one question at a time without coaching and send the learner’s answer immediately.',
  placement:
    'Ask the placement question without coaching. Use placement_unknown if the learner says they do not know.',
} as const;

export function tutoring(mode: keyof typeof guidance) {
  return { mode, guidance: guidance[mode] };
}

export function guidedResult(result: EngineResult, toolName: string) {
  const { body } = result;
  if (result.status >= 400 || !body || typeof body !== 'object') return body;
  if (toolName === 'placement_question' && 'exercise' in body)
    return { ...body, tutoring: tutoring('placement') };
  const payload = body as { run?: LessonRunPayload['run']; state?: LessonRunPayload['run'] };
  const run = payload.run ?? payload.state;
  if (run?.quiz?.current) return { ...body, tutoring: tutoring('assessment') };
  if (run?.pendingPracticeProblem || run?.pendingProblem)
    return { ...body, tutoring: tutoring('lesson') };
  return body;
}

export function resumeAfterSavedAnswer(result: EngineResult): EngineResult {
  if (result.status !== 409) return result;
  return {
    ...result,
    body: {
      ...(result.body as object),
      next: 'next_activity',
      guidance:
        'A saved answer already exists. If the learner answered in the browser, acknowledge it and resume the same session with next_activity. Never submit the chat answer for a different question.',
    },
  };
}
