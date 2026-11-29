import type { TutorLessonStage, TutorThreadDetail } from '@open-academy/engine/api';
import { apiFetch } from '../../api/authenticated-fetch.js';

export interface TutorRequestContext {
  conceptId?: string;
  conceptTitle?: string;
  activityId?: string;
  exerciseId?: string;
  questionLabel?: string;
  lessonStage?: TutorLessonStage;
  lessonProblemId?: string;
  page?: 'session' | 'lesson' | 'course' | 'map' | 'paper';
  knowledgePointId?: string;
  paperId?: string;
  pageNumber?: number;
  selection?: string;
  pageLabel?: string;
  allowed: boolean;
  enabled: boolean;
}

export type TutorMessage = TutorThreadDetail['messages'][number];

export interface TutorSendVariables {
  question: string;
  threadId: string;
  createThread: boolean;
  context: TutorRequestContext;
  clientMessageId: string;
  earlier: Array<{ clientMessageId: string; question: string }>;
  signal: AbortSignal;
  sendId: number;
}

export interface TutorSendResponse {
  thread?: {
    id: string;
    conceptId: string | null;
    title: string;
    updatedAt: string;
  };
  messages?: TutorMessage[];
  error?: string;
  superseded?: boolean;
}

export interface LocalTutorMessage {
  clientId: string;
  threadId: string;
  context: TutorRequestContext;
  content: string;
  createThread: boolean;
  status: 'sending' | 'failed';
  reason?: string;
  sendId: number;
}

export function mergeConfirmedTutorMessages(
  detail: TutorThreadDetail,
  confirmed: Iterable<TutorMessage>,
): TutorThreadDetail {
  const messages = [...detail.messages];
  for (const message of confirmed) {
    if (
      !messages.some(
        (existing) =>
          existing.id === message.id ||
          (message.clientId !== null && existing.clientId === message.clientId),
      )
    ) {
      messages.push(message);
    }
  }
  messages.sort((first, second) => Date.parse(first.createdAt) - Date.parse(second.createdAt));
  return { ...detail, messages };
}

export async function sendTutorMessage({
  question,
  threadId,
  createThread,
  context: requestContext,
  clientMessageId,
  earlier,
  signal,
}: TutorSendVariables) {
  const target = createThread
    ? '/api/tutor/threads'
    : `/api/tutor/threads/${encodeURIComponent(threadId)}/messages`;
  const response = await apiFetch(target, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal,
    body: JSON.stringify({
      question,
      clientMessageId,
      earlier,
      ...(createThread ? { threadId } : {}),
      conceptId: requestContext.conceptId ?? undefined,
      activityId: requestContext.activityId ?? undefined,
      exerciseId: requestContext.exerciseId ?? undefined,
      questionLabel: requestContext.questionLabel ?? undefined,
      lessonStage: requestContext.lessonStage ?? undefined,
      lessonProblemId: requestContext.lessonProblemId ?? undefined,
      page: requestContext.page ?? undefined,
      knowledgePointId: requestContext.knowledgePointId ?? undefined,
      paperId: requestContext.paperId ?? undefined,
      pageNumber: requestContext.pageNumber ?? undefined,
      selection: requestContext.selection ?? undefined,
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as TutorSendResponse;
  if (!response.ok) {
    throw Object.assign(new Error(payload.error ?? 'Tutor is unavailable.'), {
      reason: payload.error,
    });
  }
  return payload;
}
