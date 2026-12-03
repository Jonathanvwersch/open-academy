import { repairTutorMarkdown, TUTOR_QUESTION_MAX_LENGTH } from '@academy/shared/tutor';
import type { TutorThreadSummary } from '@open-academy/engine/api';
import { ArrowLeft, Plus, Square, X } from 'lucide-react';
import { lazy, Suspense } from 'react';
import type { StickToBottomContext } from 'use-stick-to-bottom';
import { ThinkingIndicator } from '../../components/thinking-indicator.js';
import { TortoiseMark } from '../../components/tortoise-mark.js';
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from '../../components/ui/ai/conversation.js';
import { Message, MessageContent } from '../../components/ui/ai/message.js';
import {
  PromptInput,
  PromptInputSubmit,
  PromptInputTextarea,
} from '../../components/ui/ai/prompt-input.js';
import { Alert, AlertDescription } from '../../components/ui/alert.js';
import { Button } from '../../components/ui/button.js';
import { SidebarContent, SidebarFooter, SidebarHeader } from '../../components/ui/sidebar.js';
import { Skeleton } from '../../components/ui/skeleton.js';
import type { LocalTutorMessage, TutorMessage } from './tutor-chat-helpers.js';

const LazyMarkdown = lazy(() =>
  import('../../components/markdown.js').then((module) => ({ default: module.Markdown })),
);

function TutorMarkdown({
  children,
  isStreaming = false,
  renderSvgCodeBlock,
}: {
  children: string;
  isStreaming?: boolean;
  renderSvgCodeBlock: (
    block: { language: string; source: string },
    isStreaming?: boolean,
  ) => React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="whitespace-pre-wrap break-words text-base leading-7">{children}</div>
      }
    >
      <LazyMarkdown
        wrapDisplayMath
        renderCodeBlock={(block) => renderSvgCodeBlock(block, isStreaming)}
      >
        {children}
      </LazyMarkdown>
    </Suspense>
  );
}

export function TutorConversationView({
  newChatSelected,
  selectedId,
  selectedThread,
  threads,
  detail,
  messages,
  older,
  visibleLocalMessages,
  showGreeting,
  greeting,
  isSending,
  noChats,
  selectionPreview,
  draft,
  draftLength,
  draftTooLong,
  error,
  conversationContextRef,
  onBackToList,
  onStartNewChat,
  onClose,
  onClearSelection,
  onDraftChange,
  onSend,
  onRetryFailedSend,
  onEditFailedSend,
  renderSvgCodeBlock,
}: {
  newChatSelected: boolean;
  selectedId: string;
  selectedThread: TutorThreadSummary | undefined;
  threads: { isPending: boolean; isError: boolean; error: unknown };
  detail: {
    isPending: boolean;
    isError: boolean;
    isFetching: boolean;
    error: unknown;
    refetch: () => Promise<unknown>;
  };
  messages: TutorMessage[];
  older?: { fetchNextPage: () => Promise<unknown>; isFetching: boolean; isError: boolean };
  visibleLocalMessages: LocalTutorMessage[];
  showGreeting: boolean;
  greeting: { text: string; threadId: string | null } | null;
  isSending: boolean;
  noChats: boolean;
  selectionPreview: string | null;
  draft: string;
  draftLength: number;
  draftTooLong: boolean;
  error: string;
  conversationContextRef: React.RefObject<StickToBottomContext | null>;
  onBackToList: () => void;
  onStartNewChat: () => void;
  onClose: () => void;
  onClearSelection: () => void;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  onRetryFailedSend: (message: LocalTutorMessage) => void;
  onEditFailedSend: (message: LocalTutorMessage) => void;
  renderSvgCodeBlock: (
    block: { language: string; source: string },
    isStreaming?: boolean,
  ) => React.ReactNode;
}) {
  return (
    <>
      <SidebarHeader className="border-b p-3">
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" aria-label="Chats" onClick={onBackToList}>
            <ArrowLeft aria-hidden="true" />
            <TortoiseMark className="size-5" />
            Chats
          </Button>
          <h2 data-testid="tutor-conversation-title" className="sr-only">
            {newChatSelected ? 'New chat' : (selectedThread?.title ?? 'Conversation')}
          </h2>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              aria-label="New chat"
              variant="ghost"
              size="icon"
              onClick={onStartNewChat}
            >
              <Plus aria-hidden="true" />
            </Button>
            <Button
              type="button"
              aria-label="Close tutor"
              variant="ghost"
              size="icon"
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="min-h-0 flex-1 p-0">
        <Conversation aria-label="Tutor messages" contextRef={conversationContextRef}>
          <ConversationContent className="gap-4 p-4" scrollClassName="tutor-message-scroll-area">
            {newChatSelected &&
            !showGreeting &&
            messages.length === 0 &&
            visibleLocalMessages.length === 0 ? (
              threads.isPending ? null : threads.isError ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    {threads.error instanceof Error
                      ? threads.error.message
                      : 'Tutor conversations could not be loaded.'}
                  </AlertDescription>
                </Alert>
              ) : (
                <p
                  data-testid="tutor-empty-conversation"
                  className="my-auto px-4 text-center text-sm text-muted-foreground"
                >
                  {noChats
                    ? 'No chats yet. Ask a question below.'
                    : 'Ask a question below to start a new chat.'}
                </p>
              )
            ) : null}
            {!newChatSelected &&
            selectedId &&
            detail.isPending &&
            messages.length === 0 &&
            visibleLocalMessages.length === 0 ? (
              <div
                role="status"
                aria-label="Loading conversation"
                className="flex flex-col gap-4 py-2"
              >
                <div className="space-y-2 self-start">
                  <Skeleton className="h-3 w-10" />
                  <Skeleton className="h-12 w-48 rounded-2xl" />
                </div>
                <div className="space-y-2 self-end">
                  <Skeleton className="h-3 w-10" />
                  <Skeleton className="h-12 w-56 rounded-2xl" />
                </div>
              </div>
            ) : null}
            {!newChatSelected && selectedId && detail.isError ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {detail.error instanceof Error
                    ? detail.error.message
                    : 'Tutor conversation could not be loaded.'}
                </AlertDescription>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={detail.isFetching}
                  onClick={() => void detail.refetch()}
                >
                  Retry
                </Button>
              </Alert>
            ) : null}
            {showGreeting && greeting ? (
              <Message data-testid="tutor-greeting" from="assistant">
                <p className="w-full text-left text-xs font-medium text-muted-foreground">Tutor</p>
                <MessageContent>
                  <TutorMarkdown renderSvgCodeBlock={renderSvgCodeBlock}>
                    {repairTutorMarkdown(greeting.text)}
                  </TutorMarkdown>
                </MessageContent>
              </Message>
            ) : null}
            {older ? (
              <Button
                variant="ghost"
                size="sm"
                loading={older.isFetching}
                onClick={() => void older.fetchNextPage()}
              >
                {older.isError ? 'Retry loading older messages' : 'Load older messages'}
              </Button>
            ) : null}
            {messages.map((message) => (
              <Message
                key={message.clientId ?? message.id}
                data-testid={
                  message.role === 'user' ? 'tutor-user-message' : 'tutor-assistant-message'
                }
                from={message.role === 'user' ? 'user' : 'assistant'}
              >
                <p
                  className={`w-full text-xs font-medium text-muted-foreground ${
                    message.role === 'user' ? 'text-right' : 'text-left'
                  }`}
                >
                  {message.role === 'user' ? 'You' : 'Tutor'}
                </p>
                <MessageContent className="has-[figure]:w-full">
                  <TutorMarkdown renderSvgCodeBlock={renderSvgCodeBlock}>
                    {message.role === 'assistant'
                      ? repairTutorMarkdown(message.content)
                      : message.content}
                  </TutorMarkdown>
                </MessageContent>
              </Message>
            ))}
            {visibleLocalMessages.map((message) => (
              <Message
                key={message.clientId}
                data-testid={
                  message.status === 'failed' ? 'tutor-failed-message' : 'tutor-user-message'
                }
                from="user"
              >
                <p className="w-full text-right text-xs font-medium text-muted-foreground">You</p>
                <MessageContent>
                  <TutorMarkdown renderSvgCodeBlock={renderSvgCodeBlock}>
                    {message.content}
                  </TutorMarkdown>
                </MessageContent>
                {message.status === 'failed' ? (
                  <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
                    <span>
                      Didn't send.
                      {message.reason ? ` ${message.reason}` : ''}
                    </span>
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto px-0 py-0 text-xs"
                      onClick={() => onRetryFailedSend(message)}
                    >
                      Retry
                    </Button>
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto px-0 py-0 text-xs"
                      onClick={() => onEditFailedSend(message)}
                    >
                      Edit
                    </Button>
                  </div>
                ) : null}
              </Message>
            ))}
            {isSending ? (
              <Message data-testid="tutor-thinking-bubble" from="assistant">
                <p className="w-full text-xs font-medium text-muted-foreground">Tutor</p>
                <MessageContent className="w-full">
                  <ThinkingIndicator />
                </MessageContent>
              </Message>
            ) : null}
          </ConversationContent>
          <ConversationScrollButton
            aria-label="Scroll to latest message"
            className="bg-background shadow-md dark:bg-background"
          />
        </Conversation>
      </SidebarContent>
      <SidebarFooter className="border-t p-4">
        {selectionPreview ? (
          <div className="flex items-start gap-2 rounded-md border bg-background p-2">
            <p className="min-w-0 flex-1 text-xs text-muted-foreground">
              Selected: “{selectionPreview}”
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Clear selected passage"
              onClick={onClearSelection}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        ) : null}
        <PromptInput
          className="w-full space-y-2 rounded-xl border bg-card p-2 focus-within:ring-2 focus-within:ring-ring/30"
          onSubmit={(event) => {
            event.preventDefault();
            onSend();
          }}
        >
          {error ? (
            <p role="alert" className="px-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <PromptInputTextarea
            className="max-h-[min(30dvh,16rem)] min-h-24 resize-none overflow-y-auto rounded-lg border-0 bg-transparent px-2 py-1.5 shadow-none focus-visible:border-transparent focus-visible:ring-0"
            aria-label="Ask the tutor"
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onSend();
              }
            }}
          />
          <div className="flex items-center justify-end gap-2">
            {isSending && !draft.trim() ? (
              <Button
                type="submit"
                size="icon"
                variant="default"
                className="rounded-full"
                aria-label="Stop"
              >
                <Square className="size-3.5 fill-current" aria-hidden="true" />
              </Button>
            ) : (
              <PromptInputSubmit disabled={!draft.trim() || draftTooLong}>Send</PromptInputSubmit>
            )}
            {draftLength >= TUTOR_QUESTION_MAX_LENGTH * 0.8 ? (
              <span
                data-testid="tutor-draft-length"
                className={`order-first mr-auto text-xs ${draftTooLong ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {draftTooLong
                  ? `Too long by ${(draftLength - TUTOR_QUESTION_MAX_LENGTH).toLocaleString('en-US')} characters`
                  : `${draftLength.toLocaleString('en-US')} / ${TUTOR_QUESTION_MAX_LENGTH.toLocaleString('en-US')}`}
              </span>
            ) : null}
          </div>
        </PromptInput>
      </SidebarFooter>
    </>
  );
}
