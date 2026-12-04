import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { TortoiseMark } from '../../components/tortoise-mark.js';
import { Loader } from '../../components/ui/ai/loader.js';
import { Button } from '../../components/ui/button.js';
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
} from '../../components/ui/sidebar.js';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip.js';
import { useIsMobile } from '../../hooks/use-mobile.js';
import { readBrowserStorage, writeBrowserStorage } from '../../lib/browser-storage.js';
import { ConnectYourAi } from './connect-your-ai.js';
import { tutorStatusQueryOptions } from './queries.js';
import type { TutorRequestContext } from './tutor-chat-helpers.js';
import { TutorConversationView } from './tutor-conversation-view.js';
import { checkTutorSvg, tutorSvgPlaceholder } from './tutor-svg.js';
import { TutorThreadList } from './tutor-thread-list.js';
import { useTutorChat } from './use-tutor-chat.js';
import { MIN_SIDEBAR_WIDTH, useTutorSidebarResize } from './use-tutor-sidebar-resize.js';

export function renderTutorSvgCodeBlock(
  { language, source }: { language: string; source: string },
  isStreaming = false,
) {
  if (!/\blanguage-svg\b/.test(`language-${language}`)) return undefined;
  const diagram = checkTutorSvg(source);
  if (diagram.status !== 'valid') {
    return (
      <p className="text-xs text-muted-foreground">
        {tutorSvgPlaceholder(diagram.status, isStreaming)}
      </p>
    );
  }
  return (
    <figure className="my-3 flex w-full min-w-0 justify-center rounded-lg border border-border bg-card p-3">
      <img
        src={`data:image/svg+xml;utf8,${encodeURIComponent(source)}`}
        alt={diagram.label}
        className="h-auto w-full max-w-full"
      />
    </figure>
  );
}

interface TutorContextValue {
  setContext: (context: TutorRequestContext) => void;
  clearContext: () => void;
  open: (context?: Partial<TutorRequestContext>) => void;
  openConversation: (context?: Partial<TutorRequestContext>) => void;
  startChat: (context: Partial<TutorRequestContext>, greeting: string) => void;
  isOpen: boolean;
}

const TutorContext = createContext<TutorContextValue | null>(null);
const OPEN_KEY = 'academy.tutor.open';

export function TutorContextProvider({
  children,
  routeAllowed = true,
  pushSidebar = false,
}: {
  children: React.ReactNode;
  routeAllowed?: boolean;
  pushSidebar?: boolean;
}) {
  const isMobile = useIsMobile();
  const shouldPushSidebar = pushSidebar && !isMobile;
  const [context, setContext] = useState<TutorRequestContext>({
    allowed: true,
    enabled: false,
  });
  const contextRef = useRef(context);
  contextRef.current = context;
  const [open, setOpen] = useState(() => readBrowserStorage('localStorage', OPEN_KEY) === 'true');
  const tutorFlag = useQuery(tutorStatusQueryOptions());
  const enabled = context.enabled || tutorFlag.data?.tutorEnabled === true;
  const connector = tutorFlag.data?.publicLessonsMcp;
  const visibleOpen = open && routeAllowed && context.allowed;
  const loadingTutor = !context.enabled && tutorFlag.isPending && context.allowed;

  useEffect(() => {
    writeBrowserStorage('localStorage', OPEN_KEY, String(open));
  }, [open]);

  const clearContext = useCallback(() => {
    setContext({ allowed: true, enabled: false });
  }, []);
  const clearSelection = useCallback(() => {
    setContext((current) => ({
      ...current,
      selection: undefined,
      pageLabel: current.pageLabel?.replace(/ · selected passage$/, ''),
    }));
  }, []);
  const openTutor = useCallback(
    (next?: Partial<TutorRequestContext>) => {
      if (!contextRef.current.allowed || !routeAllowed) return;
      if (next) setContext((current) => ({ ...current, ...next }));
      setOpen(true);
    },
    [routeAllowed],
  );

  const resize = useTutorSidebarResize(isMobile);
  const chat = useTutorChat({
    context,
    contextRef,
    setContext,
    clearSelection,
    open,
    setOpen,
    enabled,
    routeAllowed,
  });

  const value = useMemo<TutorContextValue>(
    () => ({
      setContext,
      clearContext,
      open: openTutor,
      openConversation: chat.openConversation,
      startChat: chat.startChat,
      isOpen: open,
    }),
    [chat.openConversation, chat.startChat, clearContext, open, openTutor],
  );

  const selectionPreview = context.selection
    ? `${context.selection.slice(0, 120)}${context.selection.length > 120 ? '…' : ''}`
    : null;

  return (
    <SidebarProvider
      open={visibleOpen}
      onOpenChange={(nextOpen) => {
        if (context.allowed && routeAllowed) setOpen(nextOpen);
      }}
      openMobile={visibleOpen}
      onOpenMobileChange={(nextOpen) => {
        if (context.allowed && routeAllowed) setOpen(nextOpen);
      }}
      disableKeyboardShortcut={!context.allowed || !routeAllowed}
      className="min-h-0 flex-1"
      style={{ '--sidebar-width': `${resize.sidebarWidth}px` } as React.CSSProperties}
    >
      <TutorContext.Provider value={value}>
        <SidebarInset as="div" className="min-h-0 min-w-0">
          {children}
        </SidebarInset>
        {routeAllowed && context.allowed && (!shouldPushSidebar || visibleOpen) ? (
          <Sidebar
            side="right"
            collapsible={shouldPushSidebar ? 'none' : 'offcanvas'}
            className={shouldPushSidebar ? 'relative h-svh min-h-0' : undefined}
            role="complementary"
            aria-label="Tutor"
          >
            {!isMobile ? (
              <hr
                aria-orientation="vertical"
                aria-label="Resize tutor"
                aria-valuenow={Math.round(resize.sidebarWidth)}
                aria-valuemin={MIN_SIDEBAR_WIDTH}
                aria-valuemax={resize.sidebarWidthMax}
                tabIndex={0}
                onPointerDown={resize.handleResizePointerDown}
                onPointerMove={resize.handleResizePointerMove}
                onPointerUp={resize.handleResizePointerUp}
                onPointerCancel={resize.handleResizePointerCancel}
                onLostPointerCapture={resize.handleResizePointerCancel}
                onKeyDown={resize.handleResizeKeyDown}
                onDoubleClick={resize.resetSidebarWidth}
                className="tutor-resize-handle absolute inset-y-0 left-[-4px] z-20 m-0 h-full w-2 cursor-col-resize border-0 bg-transparent p-0 touch-none select-none"
              />
            ) : null}
            {enabled && context.allowed ? (
              chat.view === 'list' ? (
                <TutorThreadList
                  threads={chat.threads}
                  selectedId={chat.selectedId}
                  onStartNewChat={chat.startNewChat}
                  onOpenThread={chat.openThread}
                  onClose={() => setOpen(false)}
                />
              ) : (
                <TutorConversationView
                  newChatSelected={chat.newChatSelected}
                  selectedId={chat.selectedId}
                  selectedThread={chat.selectedThread}
                  threads={chat.threads}
                  detail={chat.detail}
                  older={chat.canLoadOlder ? chat.older : undefined}
                  messages={chat.messages}
                  visibleLocalMessages={chat.visibleLocalMessages}
                  showGreeting={chat.showGreeting}
                  greeting={chat.greeting}
                  isSending={chat.isSending}
                  noChats={chat.noChats}
                  selectionPreview={selectionPreview}
                  draft={chat.draft}
                  draftLength={chat.draftLength}
                  draftTooLong={chat.draftTooLong}
                  error={chat.error}
                  conversationContextRef={chat.conversationContextRef}
                  onBackToList={() => chat.setView('list')}
                  onStartNewChat={chat.startNewChat}
                  onClose={() => setOpen(false)}
                  onClearSelection={clearSelection}
                  onDraftChange={chat.setDraft}
                  onSend={chat.send}
                  onRetryFailedSend={chat.retryFailedSend}
                  onEditFailedSend={chat.editFailedSend}
                  renderSvgCodeBlock={renderTutorSvgCodeBlock}
                />
              )
            ) : (
              <>
                <SidebarHeader className="border-b p-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-medium">
                      {connector
                        ? 'Use your own AI'
                        : chat.view === 'list'
                          ? 'Chats'
                          : 'Conversation'}
                    </h2>
                    <Button
                      type="button"
                      aria-label="Close tutor"
                      variant="ghost"
                      size="icon"
                      onClick={() => setOpen(false)}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                </SidebarHeader>
                <SidebarContent className="p-4 text-sm text-muted-foreground">
                  {loadingTutor ? (
                    <div
                      role="status"
                      aria-label="Loading tutor"
                      className="flex flex-1 items-center justify-center gap-2 p-6 text-sm text-muted-foreground"
                    >
                      <Loader size={16} aria-hidden="true" />
                      Loading tutor…
                    </div>
                  ) : connector ? (
                    <ConnectYourAi path={connector} topic={context.conceptTitle} />
                  ) : (
                    'Tutor is unavailable.'
                  )}
                </SidebarContent>
              </>
            )}
          </Sidebar>
        ) : null}
        {(enabled || connector) && context.allowed && routeAllowed && !open ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                onClick={() => setOpen(true)}
                variant="outline"
                className="fixed bottom-5 right-5 z-40 size-11 rounded-full bg-card shadow-md"
                size="icon-lg"
                aria-label={enabled ? 'Open tutor' : 'Use your own AI'}
              >
                <TortoiseMark className="size-7" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{enabled ? 'Tutor' : 'Use your own AI'}</TooltipContent>
          </Tooltip>
        ) : null}
      </TutorContext.Provider>
    </SidebarProvider>
  );
}

export function useTutorSidebar() {
  const value = useContext(TutorContext);
  if (!value) throw new Error('useTutorSidebar must be used inside TutorContextProvider');
  return value;
}

export function TutorLauncher({
  context,
  greeting = 'What would you like help with on this question?',
  children = 'Ask the tutor',
}: {
  context: Partial<TutorRequestContext>;
  greeting?: string;
  children?: React.ReactNode;
}) {
  const tutor = useTutorSidebar();
  if (context.allowed === false) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => tutor.startChat(context, greeting)}
    >
      <TortoiseMark className="size-4" />
      {children}
    </Button>
  );
}
