import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type { PlacementAnswerInput, PlacementNextPayload } from '@open-academy/engine/api';
import { tutoring } from './tutoring.js';

export function presentPlacement(result: EngineResult, placementId: string): EngineResult {
  if (result.status >= 400) return result;
  const turn = result.body as PlacementNextPayload;
  return {
    ...result,
    body: turn.complete
      ? { ...turn, next: 'get_placement_question', placementId }
      : {
          ...turn,
          target: { kind: 'placement', placementId, exerciseId: turn.exercise.id },
          next: 'submit_answer',
          tutoring: tutoring('placement'),
        },
  };
}

export async function answerPlacementTurn(
  learner: EngineLearner,
  placementId: string,
  body: PlacementAnswerInput,
) {
  return presentPlacement(await learner.placementAnswer({ placementId, body }), placementId);
}
