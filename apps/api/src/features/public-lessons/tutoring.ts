import type { EngineResult } from '@open-academy/engine';
import type { LessonRunPayload } from '@open-academy/engine/api';

const guidance = {
  lesson:
    'Introduce the idea with the worked example, then ask the supplied question and wait. If the learner asks for the answer, call explain_lesson_problem before explaining it. Continue with a fresh check.',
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
