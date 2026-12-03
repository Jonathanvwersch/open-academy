import type { TutorThreadSummary } from '@open-academy/engine/api';
import { Plus, X } from 'lucide-react';
import { AcademyMascot } from '../../components/academy-mascot.js';
import { TortoiseMark } from '../../components/tortoise-mark.js';
import { Alert, AlertDescription } from '../../components/ui/alert.js';
import { Badge } from '../../components/ui/badge.js';
import { Button } from '../../components/ui/button.js';
import { Separator } from '../../components/ui/separator.js';
import { SidebarContent, SidebarHeader } from '../../components/ui/sidebar.js';
import { Skeleton } from '../../components/ui/skeleton.js';
import { localDayOrdinal } from '../../lib/local-date.js';

function groupThreads(threads: TutorThreadSummary[]) {
  const groups = new Map<string, TutorThreadSummary[]>([
    ['Today', []],
    ['Yesterday', []],
    ['Previous 7 days', []],
    ['Older', []],
  ]);
  const todayOrdinal = localDayOrdinal(new Date());
  const sorted = [...threads].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  for (const thread of sorted) {
    const daysAgo = todayOrdinal - localDayOrdinal(new Date(thread.updatedAt));
    const group =
      daysAgo <= 0
        ? 'Today'
        : daysAgo === 1
          ? 'Yesterday'
          : daysAgo <= 8
            ? 'Previous 7 days'
            : 'Older';
    groups.get(group)?.push(thread);
  }
  return [...groups].filter(([, groupThreads]) => groupThreads.length > 0);
}

function relativeThreadTime(value: string): string {
  const date = new Date(value);
  const elapsedMinutes = Math.floor(Math.max(0, Date.now() - date.getTime()) / 60_000);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (elapsedMinutes < 1) return 'now';
  if (elapsedMinutes < 60) return formatter.format(-elapsedMinutes, 'minute');
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return formatter.format(-elapsedHours, 'hour');
  const daysAgo = localDayOrdinal(new Date()) - localDayOrdinal(date);
  return formatter.format(-Math.max(1, daysAgo), 'day');
}

export function TutorThreadList({
  threads,
  selectedId,
  onStartNewChat,
  onOpenThread,
  onClose,
}: {
  threads: {
    data?: TutorThreadSummary[];
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => Promise<unknown>;
    isPending: boolean;
    isError: boolean;
    error: unknown;
  };
  selectedId: string;
  onStartNewChat: () => void;
  onOpenThread: (threadId: string) => void;
  onClose: () => void;
}) {
  const threadGroups = groupThreads(threads.data ?? []);
  const noChats = !threads.isPending && !threads.isError && threadGroups.length === 0;

  return (
    <>
      <SidebarHeader className="border-b p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-medium">
            <TortoiseMark className="size-6" />
            Chats
          </h2>
          <div className="flex items-center gap-1">
            {threads.isPending || threads.isError || threadGroups.length > 0 ? (
              <Button type="button" variant="outline" size="sm" onClick={onStartNewChat}>
                <Plus aria-hidden="true" />
                New chat
              </Button>
            ) : null}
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
      <SidebarContent className="min-h-0 flex-1 p-2">
        {threads.isPending ? (
          <div role="status" aria-label="Loading chats" className="space-y-1 p-1">
            {['first', 'second', 'third', 'fourth'].map((row) => (
              <div
                key={row}
                data-testid="tutor-thread-skeleton"
                className="flex min-h-16 items-start justify-between gap-3 rounded-md px-3 py-2"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-[70%]" />
                  <Skeleton className="h-4 w-24 rounded-full" />
                </div>
                <Skeleton className="mt-0.5 h-3 w-10 shrink-0" />
              </div>
            ))}
          </div>
        ) : null}
        {threads.isError ? (
          <Alert variant="destructive" className="m-2">
            <AlertDescription>
              {threads.error instanceof Error
                ? threads.error.message
                : 'Tutor conversations could not be loaded.'}
            </AlertDescription>
          </Alert>
        ) : null}
        {noChats ? (
          <div
            data-testid="tutor-empty-thread-list"
            className="flex flex-col items-center gap-3 px-4 py-8 text-center"
          >
            <AcademyMascot className="size-20" />
            <p className="text-sm text-muted-foreground">No chats yet. Ask a question below.</p>
            <Button type="button" variant="outline" size="sm" onClick={onStartNewChat}>
              <Plus aria-hidden="true" />
              New chat
            </Button>
          </div>
        ) : null}
        <div className="space-y-2">
          {threadGroups.map(([group, groupThreads], index) => (
            <section key={group} className="space-y-1">
              {index > 0 ? <Separator className="my-2" /> : null}
              <h3 className="px-3 py-1 text-xs font-medium text-muted-foreground">{group}</h3>
              {groupThreads.map((thread) => (
                <Button
                  key={thread.id}
                  data-testid={`tutor-thread-${thread.id}`}
                  type="button"
                  variant="ghost"
                  aria-pressed={selectedId === thread.id}
                  className={`h-auto min-h-16 w-full cursor-pointer justify-start px-3 py-2 text-left ${
                    selectedId === thread.id ? 'bg-accent text-accent-foreground' : ''
                  }`}
                  onClick={() => onOpenThread(thread.id)}
                >
                  <span className="flex w-full min-w-0 items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{thread.title}</span>
                      {thread.conceptTitle ? (
                        <Badge
                          variant="secondary"
                          className="mt-1 max-w-full truncate text-muted-foreground"
                        >
                          {thread.conceptTitle}
                        </Badge>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {relativeThreadTime(thread.updatedAt)}
                    </span>
                  </span>
                </Button>
              ))}
            </section>
          ))}
        </div>
        {threads.hasNextPage ? (
          <Button
            variant="ghost"
            loading={threads.isFetchingNextPage}
            onClick={() => void threads.fetchNextPage()}
          >
            Load older chats
          </Button>
        ) : null}
      </SidebarContent>
    </>
  );
}
