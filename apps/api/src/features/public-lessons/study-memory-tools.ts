import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineLearner } from '@open-academy/engine';
import { tutoringMemoryRequest, tutoringMemoryUpdate } from '@open-academy/engine';
import type { TutoringMemoryPayload, TutoringMemoryRequest } from '@open-academy/engine/api';
import { z } from 'zod';
import { read, update } from '../mcp-tool-annotations.js';
import { firstAction } from './starter-guidance.js';
import type { StudyAccess } from './study-activity.js';
import { studyTool } from './study-tool-registry.js';

export const standingPreferenceGuidance =
  'When the learner repeatedly chooses a teaching style, save that preference with update_tutoring_memory so later study sessions can follow it.';
const preferenceExample =
  'For example, repeatedly choosing to try a new problem before seeing an example supports exampleOrder=quiz_first. Apply one-off or ambiguous signals to the current conversation only. Update only the fields supported by the learner’s choices, keep unrelated saved preferences, and skip writes when nothing has changed.';

export function registerTutoringMemoryTools(server: McpServer, access: StudyAccess) {
  const tool = studyTool(server, access);
  tool(
    'read_tutoring_memory',
    'Read tutoring memory',
    'Use when resuming tutoring. Returns teaching preferences, active pauses, suggested approaches and saved notes. Do not use when checking due work or editing preferences. Use get_study_progress for due work or update_tutoring_memory to change memory. Pass the topic title, conceptId and courseId when known. courseId includes notes for that course and notes with no course. sessionId applies live session preferences. sourceSessionId filters notes by origin. Search with query when the topic wording differs. Use nextCursor for additional notes. To explain a suggested approach, look up a supporting memory by id from approachEvidence.',
    tutoringMemoryRequest,
    read,
    async (learner, query) => {
      const result = await learner.tutoringMemory({ query });
      const body = result.body as TutoringMemoryPayload;
      if (
        result.status >= 400 ||
        body.memories.length ||
        body.overrides.length ||
        Object.keys(body.effectivePreferences).length
      )
        return result;
      return {
        ...result,
        body: { ...body, learning: firstAction(query.topic ?? query.conceptId) },
      };
    },
  );
  tool(
    'update_tutoring_memory',
    'Update tutoring memory',
    [
      'Use when changing preferences, review pauses or saved notes. Returns the changed preferences, override, pause, note or deletion confirmation. Do not use when retrieving notes. Use read_tutoring_memory.',
      standingPreferenceGuidance,
      preferenceExample,
      'Set change.action to set_override for temporary or session preferences, pause_reviews to pause reviews or resume_reviews to restart them on request. Remove preferences, forget notes, or clear memory only at the learner’s request. Set change.action to forget_memory for one note. Confirm the scope before setting change.action to clear_memory. This permanently removes all tutoring notes, teaching preferences, overrides and review pauses. Null removes a standing preference. Only save concise study notes with the learner’s agreement. For new notes reuse creationId if retrying. For edits and ratings use id and pass the displayed note’s updatedAt as expectedUpdatedAt. If a rating conflicts, show the revised note before asking for feedback again. Notes from a course can include courseId and sessionId.',
    ].join(' '),
    z.strictObject({
      change: tutoringMemoryUpdate.describe(
        'Choose one action. Use IDs from read_tutoring_memory for edits or removal. Confirm scope before clearing.',
      ),
    }),
    update,
    (learner, { change }) => learner.updateTutoringMemory({ body: change, source: 'mcp' }),
  );
}

export async function recallLessonMemory(learner: EngineLearner, query: TutoringMemoryRequest) {
  try {
    const result = await learner.tutoringMemory({ query });
    if (result.status !== 200) return undefined;
    const { effectivePreferences, suggestedApproaches, memories } =
      result.body as TutoringMemoryPayload;
    if (
      !Object.keys(effectivePreferences).length &&
      !suggestedApproaches.length &&
      !memories.length
    )
      return undefined;
    return {
      preferences: effectivePreferences,
      suggestedApproaches,
      notes: memories.slice(0, 3).map((note) => ({
        id: note.id,
        kind: note.kind,
        updatedAt: note.updatedAt,
        summary: note.summary,
        ...(note.kind === 'handoff' ? { nextStep: note.nextStep } : {}),
      })),
    };
  } catch {
    console.error('Academy lesson memory unavailable');
    return undefined;
  }
}
