import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineLearner } from '@open-academy/engine';
import { tutoringMemoryRequest, tutoringMemoryUpdate } from '@open-academy/engine';
import type { TutoringMemoryPayload, TutoringMemoryRequest } from '@open-academy/engine/api';
import { z } from 'zod';
import type { StudyAccess } from './study-activity.js';
import { read, studyTool, update } from './study-tool-registry.js';

export function registerTutoringMemoryTools(server: McpServer, access: StudyAccess) {
  const tool = studyTool(server, access);
  tool(
    'tutoring_memory',
    'Read tutoring memory',
    'When starting or resuming tutoring, get standing preferences, active review pauses, and saved study notes. Pass the topic title, conceptId and courseId when known. courseId includes notes for that course and notes with no course. sessionId applies live session preferences. sourceSessionId filters notes by origin. Search with query when the topic wording differs. Use nextCursor for additional notes. To explain a suggested approach, look up a supporting memory by id from approachEvidence.',
    tutoringMemoryRequest,
    read,
    (learner, query) => learner.tutoringMemory({ query }),
  );
  tool(
    'update_tutoring_memory',
    'Update tutoring memory',
    'Change stated preferences, set or end a temporary review pause, save or revise a note, record feedback, or forget memory when the learner asks. Null removes a standing preference. Use set_override for time or session limits. For new notes reuse creationId if retrying. For edits and ratings use id and pass the displayed note’s updatedAt as expectedUpdatedAt. If a rating conflicts, show the revised note before asking for feedback again. Notes from a course can include courseId and sessionId. Clear memory only at the learner’s explicit request. Only save concise study notes with the learner’s agreement.',
    z.strictObject({ change: tutoringMemoryUpdate }),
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
