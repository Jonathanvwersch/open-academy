import type { TutorThreadDetail, TutorThreadSummary } from '@open-academy/engine/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
import { refreshQueries } from '../../api/refresh-queries.js';
import { tutorThreadQueryOptions } from './queries.js';
import {
  type LocalTutorMessage,
  mergeConfirmedTutorMessages,
  sendTutorMessage,
  type TutorMessage,
} from './tutor-chat-helpers.js';

export function useTutorSendMutation({
  threadsData,
  confirmedMessagesByThread,
  requestControllersByThread,
  latestSendByThread,
  newThreadId,
  setGreeting,
  setLocalMessages,
  setLatestInFlightByThread,
  setNewChatSelected,
  setSelectedId,
  setView,
}: {
  threadsData: TutorThreadSummary[] | undefined;
  confirmedMessagesByThread: React.RefObject<Map<string, Map<string, TutorMessage>>>;
  requestControllersByThread: React.RefObject<Map<string, AbortController>>;
  latestSendByThread: React.RefObject<Map<string, number>>;
  newThreadId: React.RefObject<string>;
  setGreeting: React.Dispatch<
    React.SetStateAction<{ text: string; threadId: string | null } | null>
  >;
  setLocalMessages: React.Dispatch<React.SetStateAction<LocalTutorMessage[]>>;
  setLatestInFlightByThread: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  setNewChatSelected: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedId: React.Dispatch<React.SetStateAction<string>>;
  setView: React.Dispatch<React.SetStateAction<'list' | 'conversation'>>;
}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: sendTutorMessage,
    onSuccess: (payload, variables) => {
      if (payload.superseded) {
        if (payload.thread) {
          void refreshQueries(queryClient, {
            queryKey: ['tutor', 'thread', payload.thread.id],
          });
        }
        return;
      }
      if (payload.thread) {
        const shouldSelectCreatedThread =
          variables.createThread && newThreadId.current === payload.thread.id;
        if (shouldSelectCreatedThread) {
          const greetingThreadId = payload.thread.id;
          setGreeting((current) =>
            current && current.threadId === null
              ? { ...current, threadId: greetingThreadId }
              : current,
          );
        }
        const detailKey = ['tutor', 'thread', payload.thread.id] as const;
        const previousDetail = queryClient.getQueryData<TutorThreadDetail>(detailKey);
        const previousSummary =
          threadsData?.find((thread) => thread.id === payload.thread?.id) ?? previousDetail?.thread;
        const conceptId =
          payload.thread.conceptId ??
          previousSummary?.conceptId ??
          variables.context.conceptId ??
          null;
        const conceptTitle =
          previousSummary?.conceptTitle ??
          (conceptId === variables.context.conceptId
            ? (variables.context.conceptTitle ?? null)
            : null);
        const confirmedMessages =
          confirmedMessagesByThread.current.get(payload.thread.id) ??
          new Map<string, TutorMessage>();
        for (const message of payload.messages ?? []) {
          confirmedMessages.set(message.clientId ?? message.id, message);
        }
        confirmedMessagesByThread.current.set(payload.thread.id, confirmedMessages);
        const addedMessages = (payload.messages ?? []).filter(
          (message) =>
            !previousDetail?.messages.some(
              (existing) =>
                existing.id === message.id ||
                (message.clientId !== null && existing.clientId === message.clientId),
            ),
        );
        const mergedMessages = [...(previousDetail?.messages ?? []), ...addedMessages];
        queryClient.setQueryData<TutorThreadDetail>(detailKey, {
          thread: {
            id: payload.thread.id,
            conceptId,
            conceptTitle,
            title: payload.thread.title,
            updatedAt: payload.thread.updatedAt,
            messageCount:
              (previousSummary?.messageCount ?? previousDetail?.messages.length ?? 0) +
              addedMessages.length,
            lastMessagePreview:
              previousSummary?.lastMessagePreview ?? variables.question.slice(0, 140),
          },
          messages: mergedMessages,
        });
        const confirmedClientIds = new Set(
          mergedMessages.flatMap((message) => (message.clientId ? [message.clientId] : [])),
        );
        setLocalMessages((current) => {
          const remaining = current.filter(
            (message) =>
              message.threadId !== payload.thread?.id || !confirmedClientIds.has(message.clientId),
          );
          return remaining.length === current.length ? current : remaining;
        });
        if (shouldSelectCreatedThread) {
          setNewChatSelected(false);
          setSelectedId(payload.thread.id);
          setView('conversation');
          newThreadId.current = '';
        }
      }
    },
    onSettled: async (_payload, cause, variables) => {
      if (requestControllersByThread.current.get(variables.threadId)?.signal === variables.signal) {
        requestControllersByThread.current.delete(variables.threadId);
      }
      if (latestSendByThread.current.get(variables.threadId) !== variables.sendId) return;
      setLatestInFlightByThread((current) => {
        if (current[variables.threadId] !== variables.sendId) return current;
        const next = { ...current };
        delete next[variables.threadId];
        return next;
      });
      const options = tutorThreadQueryOptions(variables.threadId);
      await Promise.all([
        refreshQueries(queryClient, { queryKey: ['tutor', 'threads'] }),
        refreshQueries(queryClient, { queryKey: options.queryKey }),
      ]);
      let refetchedMessages: TutorMessage[] = [];
      try {
        const refreshed = await queryClient.fetchQuery({
          ...options,
          queryFn: async ({ signal }) => {
            const fresh = await getJson<TutorThreadDetail>(
              `/api/tutor/threads/${encodeURIComponent(variables.threadId)}`,
              'Tutor conversation unavailable',
              signal,
            );
            const confirmedMessages = confirmedMessagesByThread.current.get(variables.threadId);
            return confirmedMessages?.size
              ? mergeConfirmedTutorMessages(fresh, confirmedMessages.values())
              : fresh;
          },
        });
        refetchedMessages = refreshed.messages;
      } catch {}
      if (latestSendByThread.current.get(variables.threadId) !== variables.sendId) return;
      const confirmedClientIds = new Set(
        refetchedMessages.flatMap((message) => (message.clientId ? [message.clientId] : [])),
      );
      const failureReason =
        cause && typeof cause === 'object' && 'reason' in cause
          ? (cause as { reason?: unknown }).reason
          : undefined;
      const reason =
        typeof failureReason === 'string' && failureReason !== 'Tutor unavailable'
          ? failureReason
          : undefined;
      setLocalMessages((current) => {
        let changed = false;
        const next = current.flatMap((message) => {
          if (message.threadId !== variables.threadId) return [message];
          if (confirmedClientIds.has(message.clientId)) {
            changed = true;
            return [];
          }
          if (message.status !== 'sending') return [message];
          changed = true;
          return [{ ...message, status: 'failed' as const, reason }];
        });
        return changed ? next : current;
      });
    },
  });
}
