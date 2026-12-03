import { TUTOR_QUESTION_MAX_LENGTH, tutorQuestionTooLongMessage } from '@academy/shared/tutor';
import type { TutorThreadDetail } from '@open-academy/engine/api';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StickToBottomContext } from 'use-stick-to-bottom';
import { readBrowserStorage, writeBrowserStorage } from '../../lib/browser-storage.js';
import {
  fetchTutorThread,
  TutorHistoryError,
  tutorThreadQueryOptions,
  tutorThreadsQueryOptions,
} from './queries.js';
import {
  type LocalTutorMessage,
  mergeConfirmedTutorMessages,
  type TutorMessage,
  type TutorRequestContext,
} from './tutor-chat-helpers.js';
import { useTutorSendMutation } from './use-tutor-send-mutation.js';

const THREAD_KEY = 'academy.tutor.thread';

export function useTutorChat({
  context,
  contextRef,
  setContext,
  clearSelection,
  open,
  setOpen,
  enabled,
  routeAllowed,
}: {
  context: TutorRequestContext;
  contextRef: React.RefObject<TutorRequestContext>;
  setContext: React.Dispatch<React.SetStateAction<TutorRequestContext>>;
  clearSelection: () => void;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  enabled: boolean;
  routeAllowed: boolean;
}) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState(
    () => readBrowserStorage('localStorage', THREAD_KEY) || '',
  );
  const [view, setView] = useState<'list' | 'conversation'>(() =>
    readBrowserStorage('localStorage', THREAD_KEY) ? 'conversation' : 'list',
  );
  const [newChatSelected, setNewChatSelected] = useState(false);
  const [greeting, setGreeting] = useState<{ text: string; threadId: string | null } | null>(null);
  const [selectionChecked, setSelectionChecked] = useState(false);
  const [focusComposerOnOpen, setFocusComposerOnOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [localMessages, setLocalMessages] = useState<LocalTutorMessage[]>([]);
  const requestControllersByThread = useRef(new Map<string, AbortController>());
  const nextSendId = useRef(0);
  const latestSendByThread = useRef(new Map<string, number>());
  const [latestInFlightByThread, setLatestInFlightByThread] = useState<Record<string, number>>({});
  const newThreadId = useRef('');
  const conversationContextRef = useRef<StickToBottomContext | null>(null);
  const confirmedMessagesByThread = useRef(new Map<string, Map<string, TutorMessage>>());

  const threads = useInfiniteQuery({
    ...tutorThreadsQueryOptions(),
    enabled: open && enabled && context.allowed && routeAllowed,
  });
  const detailOptions = tutorThreadQueryOptions(selectedId);
  const detail = useQuery({
    ...detailOptions,
    staleTime: 0,
    queryFn: async (queryContext) => {
      const fetchDetail = detailOptions.queryFn;
      if (!fetchDetail) throw new Error('Tutor detail query is unavailable');
      const fresh = await fetchDetail(queryContext);
      const confirmedMessages = confirmedMessagesByThread.current.get(selectedId);
      return confirmedMessages?.size
        ? mergeConfirmedTutorMessages(fresh, confirmedMessages.values())
        : fresh;
    },
    enabled:
      open && view === 'conversation' && !!selectedId && enabled && context.allowed && routeAllowed,
  });

  useEffect(() => {
    if (selectedId) writeBrowserStorage('localStorage', THREAD_KEY, selectedId);
    else writeBrowserStorage('localStorage', THREAD_KEY, null);
  }, [selectedId]);

  useEffect(() => {
    if (!focusComposerOnOpen || !open || view !== 'conversation' || !routeAllowed) return;
    const frame = window.requestAnimationFrame(() => {
      document.querySelector<HTMLTextAreaElement>('[aria-label="Ask the tutor"]')?.focus();
      setFocusComposerOnOpen(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusComposerOnOpen, open, routeAllowed, view]);

  useEffect(() => {
    if (
      selectionChecked ||
      !open ||
      !enabled ||
      !context.allowed ||
      !routeAllowed ||
      !threads.isSuccess
    ) {
      return;
    }
    const missing = selectedId && !threads.data.some((thread) => thread.id === selectedId);
    const absent = detail.error instanceof TutorHistoryError && detail.error.status === 404;
    if (missing && threads.hasNextPage && !absent && !detail.isSuccess) return;
    setSelectionChecked(true);
    if (missing && (!threads.hasNextPage || absent)) {
      setSelectedId('');
      setNewChatSelected(false);
      setView('list');
    }
  }, [
    context.allowed,
    enabled,
    open,
    routeAllowed,
    selectedId,
    selectionChecked,
    threads.data,
    threads.isSuccess,
    threads.hasNextPage,
    detail.error,
    detail.isSuccess,
  ]);

  useEffect(() => {
    const threadId = newThreadId.current;
    if (
      !newChatSelected ||
      !threadId ||
      localMessages.some(
        (message) => message.status === 'sending' && message.threadId !== threadId,
      ) ||
      !threads.data?.some((thread) => thread.id === threadId)
    ) {
      return;
    }
    setSelectedId(threadId);
  }, [localMessages, newChatSelected, threads.data]);

  const mutation = useTutorSendMutation({
    threadsData: threads.data,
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
  });

  const openConversation = useCallback(
    (next?: Partial<TutorRequestContext>) => {
      if (!contextRef.current.allowed || !routeAllowed) return;
      if (next) setContext((current) => ({ ...current, ...next }));
      setError('');
      if (view !== 'conversation') {
        setDraft('');
        newThreadId.current = '';
        setNewChatSelected(true);
        setSelectedId('');
        setView('conversation');
      }
      setFocusComposerOnOpen(true);
      setOpen(true);
    },
    [contextRef, routeAllowed, setContext, setOpen, view],
  );

  const startChat = useCallback(
    (next: Partial<TutorRequestContext>, greetingText: string) => {
      if (!contextRef.current.allowed || !routeAllowed) return;
      setContext((current) => ({ ...current, ...next }));
      setError('');
      setDraft('');
      newThreadId.current = '';
      setNewChatSelected(true);
      setSelectedId('');
      setView('conversation');
      setGreeting({ text: greetingText, threadId: null });
      setFocusComposerOnOpen(true);
      setOpen(true);
    },
    [contextRef, routeAllowed, setContext, setOpen],
  );

  const cursor = detail.data?.olderCursor ?? undefined;
  const older = useInfiniteQuery({
    queryKey: ['tutor', 'olderMessages', selectedId, cursor] as const,
    initialPageParam: cursor,
    queryFn: ({ signal, pageParam }) => fetchTutorThread(selectedId, signal, pageParam),
    getNextPageParam: (page) => page.olderCursor ?? undefined,
    enabled: false,
  });
  const messages = useMemo(() => {
    const history =
      older.data?.pages
        .slice()
        .reverse()
        .flatMap((page) => page.messages) ?? [];
    return [
      ...new Map(
        [...history, ...(detail.data?.messages ?? [])].map((message) => [message.id, message]),
      ).values(),
    ];
  }, [detail.data, older.data]);
  const canLoadOlder = Boolean(cursor && (!older.data || older.hasNextPage));
  useEffect(() => {
    const confirmedClientIds = new Set(
      messages.flatMap((message) => (message.clientId ? [message.clientId] : [])),
    );
    if (!selectedId || confirmedClientIds.size === 0) return;
    setLocalMessages((current) => {
      const remaining = current.filter(
        (message) =>
          message.threadId !== selectedId ||
          message.status !== 'failed' ||
          !confirmedClientIds.has(message.clientId),
      );
      return remaining.length === current.length ? current : remaining;
    });
  }, [messages, selectedId]);

  const selectedThread =
    threads.data?.find((thread) => thread.id === selectedId) ?? detail.data?.thread;
  const showGreeting =
    (newChatSelected && greeting?.threadId === null) ||
    (greeting !== null && greeting.threadId !== null && greeting.threadId === selectedId);
  const visibleThreadId = selectedId || (newChatSelected ? newThreadId.current : '');
  const serverClientIds = new Set(
    messages.flatMap((message) => (message.clientId ? [message.clientId] : [])),
  );
  const visibleLocalMessages = localMessages
    .filter(
      (message) => message.threadId === visibleThreadId && !serverClientIds.has(message.clientId),
    )
    .sort((first, second) => first.sendId - second.sendId);
  const isSending = visibleThreadId !== '' && latestInFlightByThread[visibleThreadId] !== undefined;
  const noChats = !threads.isPending && !threads.isError && (threads.data ?? []).length === 0;
  const draftLength = draft.trim().length;
  const draftTooLong = draftLength > TUTOR_QUESTION_MAX_LENGTH;

  const startNewChat = () => {
    setDraft('');
    setError('');
    setGreeting(null);
    newThreadId.current = '';
    setNewChatSelected(true);
    setSelectedId('');
    setView('conversation');
    setFocusComposerOnOpen(true);
  };

  const openThread = (threadId: string) => {
    setError('');
    newThreadId.current = '';
    setNewChatSelected(false);
    setSelectedId(threadId);
    setView('conversation');
  };

  const submitQuestion = (
    question: string,
    threadId: string,
    createThread: boolean,
    requestContext: TutorRequestContext,
    retryClientId?: string,
  ) => {
    const cachedDetail = queryClient.getQueryData<TutorThreadDetail>(['tutor', 'thread', threadId]);
    const knownClientIds = new Set(
      cachedDetail?.messages.flatMap((message) => (message.clientId ? [message.clientId] : [])) ??
        [],
    );
    const clientMessageId = retryClientId ?? crypto.randomUUID();
    const earlier = localMessages
      .filter(
        (message) =>
          message.threadId === threadId &&
          message.clientId !== clientMessageId &&
          message.status === 'sending' &&
          !knownClientIds.has(message.clientId),
      )
      .sort((first, second) => first.sendId - second.sendId)
      .slice(0, 5)
      .map(({ clientId, content }) => ({ clientMessageId: clientId, question: content }));
    if (createThread) newThreadId.current = threadId;
    requestControllersByThread.current.get(threadId)?.abort();
    const controller = new AbortController();
    requestControllersByThread.current.set(threadId, controller);
    const sendId = nextSendId.current + 1;
    nextSendId.current = sendId;
    latestSendByThread.current.set(threadId, sendId);
    setLatestInFlightByThread((current) => ({ ...current, [threadId]: sendId }));
    setLocalMessages((current) => {
      const existing = current.some((message) => message.clientId === clientMessageId);
      if (!existing) {
        return [
          ...current,
          {
            clientId: clientMessageId,
            threadId,
            content: question,
            context: requestContext,
            createThread,
            status: 'sending',
            sendId,
          },
        ];
      }
      return current.map((message) =>
        message.clientId === clientMessageId
          ? { ...message, status: 'sending', reason: undefined, sendId }
          : message,
      );
    });
    setError('');
    mutation.mutate({
      question,
      threadId,
      createThread,
      context: requestContext,
      clientMessageId,
      earlier,
      signal: controller.signal,
      sendId,
    });
    conversationContextRef.current?.scrollToBottom();
    if (requestContext.selection) clearSelection();
  };

  const send = () => {
    const question = draft.trim();
    if (!question) {
      const controller = requestControllersByThread.current.get(visibleThreadId);
      controller?.abort();
      return;
    }
    if (draftTooLong) {
      setError(tutorQuestionTooLongMessage());
      return;
    }
    const createThread = newChatSelected || !selectedId;
    const threadId = createThread ? newThreadId.current || crypto.randomUUID() : selectedId;
    setDraft('');
    submitQuestion(question, threadId, createThread, context);
  };

  const retryFailedSend = (failedMessage: LocalTutorMessage) => {
    submitQuestion(
      failedMessage.content,
      failedMessage.threadId,
      failedMessage.createThread,
      failedMessage.context,
      failedMessage.clientId,
    );
  };

  const editFailedSend = (failedMessage: LocalTutorMessage) => {
    setDraft((current) =>
      current.trim() ? `${failedMessage.content}\n${current}` : failedMessage.content,
    );
    setLocalMessages((current) =>
      current.filter((message) => message.clientId !== failedMessage.clientId),
    );
    setError('');
  };

  return {
    selectedId,
    view,
    setView,
    newChatSelected,
    greeting,
    draft,
    setDraft,
    error,
    threads,
    detail,
    messages,
    selectedThread,
    older,
    canLoadOlder,
    showGreeting,
    visibleLocalMessages,
    isSending,
    noChats,
    draftLength,
    draftTooLong,
    conversationContextRef,
    openConversation,
    startChat,
    startNewChat,
    openThread,
    send,
    retryFailedSend,
    editFailedSend,
  };
}
