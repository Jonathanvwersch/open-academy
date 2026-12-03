import type { CourseCatalogPayload } from '@open-academy/engine/api';
import { useQuery } from '@tanstack/react-query';
import { Link, useRouterState } from '@tanstack/react-router';
import { Activity, BookOpen, House, ListOrdered, RotateCcw, Settings, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { BrandLockup } from '../components/brand-lockup.js';
import { isLayout, LayoutShapeLayer } from '../components/layout-shapes.js';
import type { Layout } from '../components/page-layout-skeleton.js';
import { measureLayout } from '../components/page-layout-skeleton.js';
import { Button } from '../components/ui/button.js';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from '../components/ui/sidebar.js';
import { Skeleton } from '../components/ui/skeleton.js';
import { coursesQueryOptions } from '../features/course/queries.js';
import { dueReviewCountQueryOptions } from '../features/reviews/queries.js';
import { useCurrentCourseId } from '../lib/current-course.js';
import type { LearningActivity } from '../lib/current-learning-activity.js';

const SIDEBAR_COURSE_GROUPS_KEY = 'academy.sidebar-course-groups';
const SIDEBAR_COURSE_LAYOUT_KEY = `academy.sidebar-course-layout.${import.meta.env.PROD ? new URL(import.meta.url).pathname : 'dev-3'}`;
const DEFAULT_SIDEBAR_COURSE_GROUP_COUNTS = [1, 3];
const COURSE_SKELETON_TITLE_WIDTHS = ['w-3/4', 'w-3/5', 'w-[68%]'];
const COURSE_SKELETON_GROUP_KEYS = Array.from({ length: 12 }, (_, index) => `group-${index + 1}`);
const COURSE_SKELETON_ROW_KEYS = Array.from({ length: 30 }, (_, index) => `row-${index + 1}`);

const navigation = [
  { label: 'Learn', to: '/', icon: House },
  { label: 'Courses', to: '/courses', icon: BookOpen },
  { label: 'Up next', to: '/map', icon: ListOrdered },
  { label: 'Reviews', to: '/reviews', icon: RotateCcw },
  { label: 'Progress', to: '/progress', icon: Activity },
] as const;

function readSidebarCourseGroupCounts(): number[] {
  try {
    const stored = window.localStorage.getItem(SIDEBAR_COURSE_GROUPS_KEY);
    if (!stored) return [...DEFAULT_SIDEBAR_COURSE_GROUP_COUNTS];
    const counts: unknown = JSON.parse(stored);
    if (
      Array.isArray(counts) &&
      counts.length >= 1 &&
      counts.length <= 12 &&
      counts.every(
        (count: unknown) =>
          typeof count === 'number' && Number.isInteger(count) && count > 0 && count <= 30,
      )
    ) {
      return counts as number[];
    }
  } catch {}
  return [...DEFAULT_SIDEBAR_COURSE_GROUP_COUNTS];
}

function writeSidebarCourseGroupCounts(counts: number[]) {
  try {
    window.localStorage.setItem(SIDEBAR_COURSE_GROUPS_KEY, JSON.stringify(counts));
  } catch {}
}

function readSidebarCourseLayout(width: number): Layout | undefined {
  if (width <= 0) return undefined;
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(SIDEBAR_COURSE_LAYOUT_KEY) ?? '{}',
    ) as Record<string, unknown> | null;
    const layout = stored?.[String(Math.round(width))];
    return isLayout(layout) ? layout : undefined;
  } catch {}
  return undefined;
}

function writeSidebarCourseLayout(width: number, layout: Layout) {
  if (width <= 0) return;
  try {
    const stored = JSON.parse(window.localStorage.getItem(SIDEBAR_COURSE_LAYOUT_KEY) ?? '{}');
    const layouts =
      stored && typeof stored === 'object' && !Array.isArray(stored)
        ? (stored as Record<string, unknown>)
        : {};
    window.localStorage.setItem(
      SIDEBAR_COURSE_LAYOUT_KEY,
      JSON.stringify({ ...layouts, [String(Math.round(width))]: layout }),
    );
  } catch {}
}

function isActive(pathname: string, to: string) {
  return pathname === to || (to !== '/' && pathname.startsWith(to));
}

interface AppSidebarViewProps {
  learningActivity?: LearningActivity | null;
  courses?: CourseCatalogPayload;
  loadingCourses: boolean;
  reviewsDue?: number;
  loadingReviews: boolean;
}

export function AppSidebarView({
  learningActivity,
  courses,
  loadingCourses,
  reviewsDue,
  loadingReviews,
}: AppSidebarViewProps) {
  const currentCourseId = useCurrentCourseId();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { isMobile, state, setOpenMobile } = useSidebar();
  const isQuiz = pathname.startsWith('/quizzes/');
  useEffect(() => {
    if (isQuiz) setOpenMobile(false);
  }, [isQuiz, setOpenMobile]);
  const showExpandedGroups = state !== 'collapsed' || isMobile;
  const activeCourseGroups =
    courses?.subjects
      .map((subject) => ({
        ...subject,
        courses: subject.courses.filter((course) => course.status === 'active'),
      }))
      .filter((subject) => subject.courses.length > 0) ?? [];
  const activeCourses = activeCourseGroups.flatMap((subject) => subject.courses);
  const [loadingCourseGroupCounts] = useState(readSidebarCourseGroupCounts);
  const [courseSection, setCourseSection] = useState<HTMLDivElement | null>(null);
  const [sidebarCourseLayout, setSidebarCourseLayout] = useState<Layout>();
  useEffect(() => {
    if (loadingCourses || !courses) return;
    const counts = courses.subjects
      .map((subject) => subject.courses.filter((course) => course.status === 'active').length)
      .filter((count) => count > 0);
    if (counts.length) writeSidebarCourseGroupCounts(counts);
  }, [courses, loadingCourses]);
  useLayoutEffect(() => {
    const element = courseSection;
    if (!element || !showExpandedGroups) return;
    const update = () => {
      const width = element.getBoundingClientRect().width;
      if (width > 0) setSidebarCourseLayout(readSidebarCourseLayout(width));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [courseSection, showExpandedGroups]);
  useEffect(() => {
    const element = courseSection;
    const hasActiveCourses =
      courses?.subjects.some((subject) =>
        subject.courses.some((course) => course.status === 'active'),
      ) ?? false;
    if (!element || loadingCourses || !showExpandedGroups || !hasActiveCourses) return;
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    const capture = () => {
      if (!active) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!active || !element.isConnected || document.fonts.status !== 'loaded') return;
        const width = element.getBoundingClientRect().width;
        const layout = measureLayout(element);
        if (layout.shapes.length) {
          writeSidebarCourseLayout(width, layout);
          setSidebarCourseLayout(layout);
        }
      }, 120);
    };
    const resize = new ResizeObserver(capture);
    const mutations = new MutationObserver(capture);
    resize.observe(element);
    mutations.observe(element, { childList: true, subtree: true, characterData: true });
    void document.fonts.ready.then(capture);
    capture();
    return () => {
      active = false;
      clearTimeout(timer);
      resize.disconnect();
      mutations.disconnect();
    };
  }, [courseSection, courses, loadingCourses, showExpandedGroups]);
  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };
  const renderCourseSkeletons = (count: number, groupKey: string) =>
    COURSE_SKELETON_ROW_KEYS.slice(0, count).map((rowKey, index) => (
      <SidebarMenuItem
        key={`${groupKey}-${rowKey}`}
        data-testid="sidebar-course-skeleton"
        aria-hidden="true"
      >
        <div className="flex h-9 items-center gap-2 rounded-md px-2">
          <Skeleton
            className={`h-4 ${COURSE_SKELETON_TITLE_WIDTHS[index % COURSE_SKELETON_TITLE_WIDTHS.length] ?? 'w-3/4'}`}
          />
          <Skeleton className="ml-auto h-3 w-8 shrink-0" />
        </div>
      </SidebarMenuItem>
    ));

  const renderCourse = (course: (typeof activeCourseGroups)[number]['courses'][number]) => {
    const isActive =
      currentCourseId === course.id ||
      pathname === `/courses/${course.id}` ||
      pathname.startsWith(`/courses/${course.id}/`);
    const content = (
      <>
        <span className="min-w-0 flex-1 whitespace-normal break-words text-sm">{course.title}</span>
        <span className="ml-auto shrink-0 text-xs font-normal tabular-nums text-muted-foreground">
          {course.topicsDone}/{course.topicsTotal}
        </span>
      </>
    );
    return (
      <SidebarMenuItem key={course.id}>
        {isActive ? (
          <SidebarMenuButton
            asChild
            isActive={!isMobile}
            className="h-auto min-h-8 items-start py-2 text-sm"
          >
            <Link
              to="/courses/$courseId"
              params={{ courseId: course.id }}
              preload="intent"
              aria-label={`${course.title}, ${course.topicsDone} of ${course.topicsTotal} topics done`}
              onClick={closeMobile}
            >
              {content}
            </Link>
          </SidebarMenuButton>
        ) : (
          <SidebarMenuButton asChild className="h-auto min-h-8 items-start py-2 text-sm">
            <Link
              to="/courses/$courseId"
              params={{ courseId: course.id }}
              preload="intent"
              aria-label={`Open ${course.title}`}
              onClick={closeMobile}
            >
              {content}
            </Link>
          </SidebarMenuButton>
        )}
      </SidebarMenuItem>
    );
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
              {navigation.map(({ label, to, icon: Icon }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton
                    asChild
                    isActive={
                      !isMobile &&
                      (isActive(pathname, to) ||
                        (to === '/' && !showExpandedGroups && Boolean(learningActivity)))
                    }
                    tooltip={label}
                    className="text-sm"
                  >
                    <Link
                      to={to}
                      aria-label={label}
                      activeOptions={{ exact: to === '/' }}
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
                  {to === '/' && pathname !== '/' && showExpandedGroups && learningActivity ? (
                    <SidebarMenu className="mt-0.5 ml-2 w-auto border-l border-sidebar-border pl-2">
                      <SidebarMenuItem>
                        <div
                          aria-current="page"
                          title={[learningActivity.title, learningActivity.subtitle]
                            .filter(Boolean)
                            .join(' · ')}
                          className="min-w-0 rounded-md bg-sidebar-accent px-2 py-1.5 text-sm font-medium text-sidebar-accent-foreground"
                        >
                          <span className="block truncate">{learningActivity.title}</span>
                          {learningActivity.subtitle ? (
                            <span className="block truncate text-xs font-normal text-muted-foreground">
                              {learningActivity.subtitle}
                            </span>
                          ) : null}
                        </div>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  ) : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {showExpandedGroups ? (
          <div
            ref={setCourseSection}
            data-testid="sidebar-course-section"
            className="w-full min-w-0"
          >
            {loadingCourses ? (
              sidebarCourseLayout ? (
                <div
                  data-testid="sidebar-course-layout-skeleton"
                  aria-hidden="true"
                  className="relative w-full"
                  style={{ height: sidebarCourseLayout.height }}
                >
                  <LayoutShapeLayer
                    shapes={sidebarCourseLayout.shapes}
                    ruleColor="sidebar-border"
                  />
                </div>
              ) : loadingCourseGroupCounts.length > 1 ? (
                COURSE_SKELETON_GROUP_KEYS.slice(0, loadingCourseGroupCounts.length).map(
                  (groupKey, groupIndex) => (
                    <SidebarGroup
                      key={groupKey}
                      data-testid="sidebar-course-skeleton-group"
                      aria-hidden="true"
                      className="px-2 pt-3 pb-1"
                    >
                      <SidebarGroupLabel className="text-sm font-semibold text-sidebar-foreground">
                        <Skeleton className="h-4 w-20" />
                      </SidebarGroupLabel>
                      <SidebarGroupContent>
                        <SidebarMenu className="ml-2 w-auto gap-0.5 border-l border-sidebar-border pl-2">
                          {renderCourseSkeletons(
                            loadingCourseGroupCounts[groupIndex] ?? 1,
                            groupKey,
                          )}
                        </SidebarMenu>
                      </SidebarGroupContent>
                    </SidebarGroup>
                  ),
                )
              ) : (
                <SidebarGroup
                  data-testid="sidebar-course-skeleton-group"
                  aria-hidden="true"
                  className="px-2 py-1"
                >
                  <SidebarGroupLabel>
                    <Skeleton className="h-4 w-20" />
                  </SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu className="gap-1">
                      {renderCourseSkeletons(loadingCourseGroupCounts[0] ?? 1, 'group-1')}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              )
            ) : activeCourses.length > 0 ? (
              activeCourseGroups.length > 1 ? (
                activeCourseGroups.map((subject) => (
                  <SidebarGroup key={subject.id} className="px-2 pt-3 pb-1">
                    <SidebarGroupLabel className="text-sm font-semibold text-sidebar-foreground">
                      {subject.title}
                    </SidebarGroupLabel>
                    <SidebarGroupContent>
                      <SidebarMenu className="ml-2 w-auto gap-0.5 border-l border-sidebar-border pl-2">
                        {subject.courses.map(renderCourse)}
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </SidebarGroup>
                ))
              ) : (
                <SidebarGroup className="px-2 py-1">
                  <SidebarGroupLabel>My courses</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu className="gap-1">
                      {activeCourseGroups.flatMap((subject) => subject.courses.map(renderCourse))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              )
            ) : null}
          </div>
        ) : null}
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
  const coursesQuery = useQuery(coursesQueryOptions());
  const reviewsQuery = useQuery(dueReviewCountQueryOptions());
  return (
    <AppSidebarView
      learningActivity={learningActivity}
      courses={coursesQuery.data}
      loadingCourses={coursesQuery.isPending && !coursesQuery.data}
      reviewsDue={reviewsQuery.data?.dueNow}
      loadingReviews={reviewsQuery.isPending && !reviewsQuery.data}
    />
  );
}
