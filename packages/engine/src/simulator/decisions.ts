import type { ContentIndex } from '../course/types.js';
import { decisionSeed, seededRandom } from './driver.js';
import type { SimulationProfile } from './profiles.js';
import type { ProfileRuntime } from './runtime-types.js';
import { answerFor, exerciseFor, wrongAnswerFor } from './support.js';
import { object, text } from './value.js';

export function decisionRandom(
  profile: SimulationProfile,
  day: string | number,
  activityId: string,
  exerciseId: string,
  attempt: number,
): number {
  return seededRandom(decisionSeed(profile, day, activityId, exerciseId, attempt))();
}

function profileAccuracy(
  profile: SimulationProfile,
  conceptId: string,
  day: number,
  lastPracticed: ReadonlyMap<string, number>,
): number {
  if (profile === 'diligent' || profile === 'graph-change') return 1;
  if (profile === 'struggling') return 0.6;
  if (profile === 'rushing') return 0.4;
  if (profile === 'forgetful') {
    const lastDay = lastPracticed.get(conceptId);
    const daysSince = lastDay === undefined ? 0 : Math.max(0, day - lastDay);
    return Math.max(0.4, 0.95 * 0.97 ** daysSince);
  }
  return 0.85;
}

export function answerForProfile(
  content: ContentIndex,
  exerciseId: string,
  seed: number,
  correct: boolean,
  partialExplain = false,
): unknown {
  const exercise = exerciseFor(content, exerciseId, seed);
  const answer = correct
    ? answerFor(content, exerciseId, seed)
    : wrongAnswerFor(content, exerciseId, seed);
  if (exercise.type !== 'explain') return answer;
  const answerObject = object(answer);
  return {
    text: text(answerObject.text) ?? 'A correct explanation.',
    metCriteria: correct
      ? exercise.rubric
          .slice(0, partialExplain ? exercise.rubric.length - 1 : undefined)
          .map((item) => item.id)
      : [],
  };
}

export function wantsCorrect(
  runtime: ProfileRuntime,
  conceptId: string,
  day: number,
  activityId: string,
  exerciseId: string,
): boolean {
  const activityKey =
    runtime.activityKeyById.get(activityId) ?? `day:${day}|unmapped-activity:${exerciseId}`;
  const attemptKey = `${activityKey}|${exerciseId}`;
  const attempt = (runtime.decisionAttempts.get(attemptKey) ?? 0) + 1;
  runtime.decisionAttempts.set(attemptKey, attempt);
  const random = decisionRandom(runtime.profile, day, activityKey, exerciseId, attempt);
  const accuracy = profileAccuracy(runtime.profile, conceptId, day, runtime.lastPracticed);
  return random < accuracy;
}

export function recordOutcome(
  runtime: ProfileRuntime,
  conceptId: string,
  day: number,
  correct: number,
) {
  runtime.answered += 1;
  if (correct < 1) runtime.wrongAnswers += 1;
  runtime.lastPracticed.set(conceptId, day);
}
