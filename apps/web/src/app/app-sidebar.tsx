import type { AuthPayload } from '@open-academy/engine/api';
import { useQuery } from '@tanstack/react-query';
import { Link, useRouterState } from '@tanstack/react-router';
import { Compass, House, Library, RotateCcw, X } from 'lucide-react';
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
import { SidebarAccount } from './sidebar-account.js';

const navigation = [
  { label: 'Learn', to: '/', icon: House },
  { label: 'Reviews', to: '/reviews', icon: RotateCcw },
  { label: 'Library', to: '/courses', icon: Library },
  { label: 'Browse courses', to: '/courses/browse', icon: Compass },
] as const;

function isActive(pathname: string, to: string) {
  return pathname === to || (to !== '/' && pathname.startsWith(to));
}

interface AppSidebarViewProps {
  auth?: AuthPayload;
  learningActivity?: LearningActivity | null;
  reviewsDue?: number;
  loadingReviews: boolean;
}

export function AppSidebarView({
  auth,
  learningActivity,
  reviewsDue,
  loadingReviews,
}: AppSidebarViewProps) {
  const { pathname, search } = useRouterState({ select: (state) => state.location });
  const inCatalog =
    pathname === '/courses/browse' ||
    (pathname.startsWith('/courses/') && search.from === 'catalog');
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
                const courseNav = inCatalog ? '/courses/browse' : '/courses';
                const active =
                  to === '/courses' || to === '/courses/browse'
                    ? to === courseNav && isActive(pathname, '/courses')
                    : isActive(pathname, to) ||
                      (to === '/' && (pathname === '/map' || pathname === '/progress'));
                const subEntry = to === '/' && pathname !== '/' ? learningActivity : null;
                const showSubEntry = showExpandedGroups && subEntry;
                return (
                  <SidebarMenuItem
                    key={to}
                    className={
                      to === '/courses/browse'
                        ? 'mt-2 border-t border-sidebar-border pt-2'
                        : undefined
                    }
                  >
                    <SidebarMenuButton
                      asChild
                      isActive={
                        !isMobile &&
                        ((active && !showSubEntry) ||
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
        <SidebarAccount auth={auth} closeMobile={closeMobile} />
      </SidebarFooter>
    </Sidebar>
  );
}

export function AppSidebar({
  auth,
  learningActivity,
}: {
  auth?: AuthPayload;
  learningActivity: LearningActivity | null;
}) {
  const reviewsQuery = useQuery(dueReviewCountQueryOptions());
  return (
    <AppSidebarView
      auth={auth}
      learningActivity={learningActivity}
      reviewsDue={reviewsQuery.data?.dueNow}
      loadingReviews={reviewsQuery.isPending && !reviewsQuery.data}
    />
  );
}
