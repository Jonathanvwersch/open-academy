export function isDontRemember(answer: unknown) {
  return (
    typeof answer === 'object' &&
    answer !== null &&
    Object.keys(answer).length === 1 &&
    'dontRemember' in answer &&
    answer.dontRemember === true
  );
}

export function attemptAllowsRetry(attempt: {
  mode: string;
  attemptNo: number;
  correct: number;
  feedback: unknown;
}): boolean {
  const feedback = attempt.feedback as { followUp?: unknown } | null;
  if (attempt.attemptNo >= 2) return false;
  return (
    (attempt.mode === 'practice' && attempt.correct === 0) ||
    ((attempt.mode === 'practice' || attempt.mode === 'review') && feedback?.followUp === true)
  );
}

export function attemptFeedback(retryAllowed: boolean, type: string | undefined, feedback: string) {
  // Authored option and common-wrong feedback can contain the entire solution.
  // Explanation graders give individual coaching alongside the self-check rubric.
  return retryAllowed && type !== 'explain'
    ? 'Review the question and try again. Ask for a hint if you need one.'
    : feedback;
}
