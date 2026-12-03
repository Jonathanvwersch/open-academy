import { useQuery } from '@tanstack/react-query';
import { Link, useMatch, useRouterState } from '@tanstack/react-router';
import { Activity, BookOpen, House, ListOrdered, RotateCcw, Settings, X } from 'lucide-react';
import { useEffect } from 'react';
import { BrandLockup } from '../components/brand-lockup.js';
import { Button } from '../components/ui/button.js';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from '../components/ui/sidebar.js';
import { Skeleton } from '../components/ui/skeleton.js';
import { dueReviewCountQueryOptions } from '../features/reviews/queries.js';
import type { LearningActivity } from '../lib/current-learning-activity.js';

const navigation = [
  { label: 'Learn', to: '/', icon: House },
  { label: 'Courses', to: '/courses', icon: BookOpen },
  { label: 'Up next', to: '/map', icon: ListOrdered },
  { label: 'Reviews', to: '/reviews', icon: RotateCcw },
  { label: 'Progress', to: '/progress', icon: Activity },
] as const;

function isActive(pathname: string, to: string) {
  return pathname === to || (to !== '/' && pathname.startsWith(to));
}

interface AppSidebarViewProps {
  learningActivity?: LearningActivity | null;
  reviewsDue?: number;
  loadingReviews: boolean;
}

export function AppSidebarView({
  learningActivity,
  reviewsDue,
  loadingReviews,
}: AppSidebarViewProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const courseTitle = useMatch({
    from: '/courses/$courseId',
    shouldThrow: false,
    select: (match) => match.loaderData?.course.title,
  });
  const { isMobile, state, setOpenMobile } = useSidebar();
  const isQuiz = pathname.startsWith('/quizzes/');
  useEffect(() => {
    if (isQuiz) setOpenMobile(false);
  }, [isQuiz, setOpenMobile]);
  const showExpandedGroups = state !== 'collapsed' || isMobile;
  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };
  return (
    <Sidebar
      side="left"
      collapsible={isQuiz ? 'offcanvas' : 'icon'}
      mobileWidth="18rem"
      role="navigation"
      aria-label="Main navigation"
    >
      <SidebarHeader
        className={`h-14 shrink-0 border-b border-sidebar-border px-2 py-0 ${
          !isMobile && state === 'collapsed'
            ? 'items-center justify-center'
            : 'flex-row items-center justify-between'
        }`}
      >
        {!isMobile && state === 'collapsed' ? (
          <SidebarTrigger
            aria-label="Expand navigation"
            title="Expand navigation"
            className="shrink-0"
          />
        ) : (
          <>
            <Link
              to="/"
              aria-label="Open Academy home"
              onClick={closeMobile}
              className="flex h-full min-w-0 flex-1 items-center rounded-md px-2 text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandLockup size="sm" />
            </Link>
            {isMobile ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close navigation"
                className="shrink-0"
                onClick={closeMobile}
              >
                <X aria-hidden="true" />
              </Button>
            ) : (
              <SidebarTrigger
                aria-label="Collapse navigation"
                title="Collapse navigation"
                className="shrink-0"
              />
            )}
          </>
        )}
      </SidebarHeader>
      <SidebarContent className="py-2">
        <SidebarGroup className="px-2 py-1">
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {navigation.map(({ label, to, icon: Icon }) => {
                const subEntry: LearningActivity | null | undefined =
                  to === '/' && pathname !== '/'
                    ? learningActivity
                    : to === '/courses' && courseTitle
                      ? { title: courseTitle }
                      : null;
                const showSubEntry = showExpandedGroups && subEntry;
                return (
                  <SidebarMenuItem key={to}>
                    <SidebarMenuButton
                      asChild
                      isActive={
                        !isMobile &&
                        ((isActive(pathname, to) && !showSubEntry) ||
                          (to === '/' && !showExpandedGroups && Boolean(learningActivity)))
                      }
                      tooltip={label}
                      className="text-sm"
                    >
                      <Link
                        to={to}
                        aria-label={label}
                        activeOptions={{ exact: to === '/' || to === '/courses' }}
                        onClick={closeMobile}
                      >
                        <Icon aria-hidden="true" />
                        <span>{label}</span>
                        {label === 'Reviews' && loadingReviews ? (
                          <SidebarMenuBadge data-testid="reviews-due-skeleton" aria-hidden="true">
                            <Skeleton className="size-3 rounded-sm" />
                          </SidebarMenuBadge>
                        ) : label === 'Reviews' && reviewsDue !== undefined && reviewsDue > 0 ? (
                          <SidebarMenuBadge data-testid="reviews-due-count">
                            {reviewsDue}
                          </SidebarMenuBadge>
                        ) : null}
                      </Link>
                    </SidebarMenuButton>
                    {showSubEntry ? (
                      <SidebarMenu className="mt-0.5 ml-2 w-auto border-l border-sidebar-border pl-2">
                        <SidebarMenuItem>
                          <div
                            aria-current="page"
                            title={[showSubEntry.title, showSubEntry.subtitle]
                              .filter(Boolean)
                              .join(' · ')}
                            className="min-w-0 rounded-md bg-sidebar-accent px-2 py-1.5 text-sm font-medium text-sidebar-accent-foreground"
                          >
                            <span className="block truncate">{showSubEntry.title}</span>
                            {showSubEntry.subtitle ? (
                              <span className="block truncate text-xs font-normal text-muted-foreground">
                                {showSubEntry.subtitle}
                              </span>
                            ) : null}
                          </div>
                        </SidebarMenuItem>
                      </SidebarMenu>
                    ) : null}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={!isMobile && isActive(pathname, '/settings')}
              tooltip="Settings"
              className="text-sm"
            >
              <Link to="/settings" aria-label="Settings" onClick={closeMobile}>
                <Settings aria-hidden="true" />
                <span>Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

export function AppSidebar({ learningActivity }: { learningActivity: LearningActivity | null }) {
  const reviewsQuery = useQuery(dueReviewCountQueryOptions());
  return (
    <AppSidebarView
      learningActivity={learningActivity}
      reviewsDue={reviewsQuery.data?.dueNow}
      loadingReviews={reviewsQuery.isPending && !reviewsQuery.data}
    />
  );
}
