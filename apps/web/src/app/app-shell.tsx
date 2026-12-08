import type { AuthPayload } from '@open-academy/engine/api';
import { useQuery } from '@tanstack/react-query';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { Toaster } from 'sonner';
import { BrandLockup } from '../components/brand-lockup.js';
import { PageLoadingIndicator, useCapturePageLayout } from '../components/page-layout-skeleton.js';
import { PageSkeleton } from '../components/skeletons.js';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '../components/ui/sidebar.js';
import { TooltipProvider } from '../components/ui/tooltip.js';
import { authQueryOptions } from '../features/auth/queries.js';
import { SaveProgressPrompt } from '../features/auth/save-progress-prompt.js';
import { isPublicOnlyPath, isPublicPath, normalizePath } from '../features/landing/public-paths.js';
import { PendingTutorSidebar, TutorContextProvider } from '../features/tutor/tutor-sidebar.js';
import { hasAppShellHint } from '../lib/app-shell-hint.js';
import { readBrowserStorage, writeBrowserStorage } from '../lib/browser-storage.js';
import {
  type LearningActivity,
  LearningActivityContext,
} from '../lib/current-learning-activity.js';
import { hostRole } from '../lib/site-origins.js';
import { AppSidebar, AppSidebarView } from './app-sidebar.js';

const SIDEBAR_STORAGE_KEY = 'academy.app-sidebar.open';

function initialSidebarOpen() {
  return readBrowserStorage('localStorage', SIDEBAR_STORAGE_KEY) !== 'false';
}

function useAppSidebarOpenState() {
  const [sidebarOpen, setSidebarOpen] = useState(initialSidebarOpen);
  const updateSidebarOpen = useCallback((open: boolean) => {
    setSidebarOpen(open);
    writeBrowserStorage('localStorage', SIDEBAR_STORAGE_KEY, String(open));
  }, []);
  return { sidebarOpen, updateSidebarOpen };
}

function pageFrameClassName(pathname: string) {
  if (pathname.startsWith('/papers/')) {
    return 'flex min-h-0 min-w-0 w-full flex-1 flex-col px-0 py-0';
  }
  return '@container/page mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col px-4 pt-6 pb-20 sm:px-6 sm:py-8 md:pt-3';
}

function allowsTutor(pathname: string) {
  return !pathname.startsWith('/quizzes/') && !pathname.startsWith('/placement');
}

function MobileAppHeader({ hidden = false }: { hidden?: boolean } = {}) {
  return (
    <header
      data-testid="mobile-app-header"
      aria-hidden={hidden}
      inert={hidden}
      className={`sticky top-0 z-10 flex shrink-0 items-center gap-3 bg-card px-3 transition-[height,opacity] duration-200 ease-out motion-reduce:transition-none md:hidden ${
        hidden ? 'pointer-events-none h-0 overflow-hidden opacity-0' : 'h-14 border-b opacity-100'
      }`}
    >
      <SidebarTrigger aria-label="Open navigation" title="Open navigation" />
      <Link to="/" aria-label="Open Academy home" className="flex min-w-0 items-center">
        <BrandLockup size="sm" />
      </Link>
    </header>
  );
}

function SkipToContent() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:font-medium"
    >
      Skip to main content
    </a>
  );
}

function AppShellSkeleton() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isPaperReader = pathname.startsWith('/papers/');
  const { sidebarOpen, updateSidebarOpen } = useAppSidebarOpenState();
  return (
    <TooltipProvider>
      <SidebarProvider
        data-testid="app-shell-skeleton"
        open={sidebarOpen}
        onOpenChange={updateSidebarOpen}
        disableKeyboardShortcut
      >
        <SkipToContent />
        <AppSidebarView loadingReviews />
        <SidebarInset
          className={isPaperReader ? 'h-dvh min-h-0 min-w-0 overflow-hidden' : 'min-w-0'}
        >
          <MobileAppHeader />
          <div className="flex min-h-0 min-w-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
              <div
                id="main-content"
                tabIndex={-1}
                data-page-frame
                className={pageFrameClassName(pathname)}
              >
                <PageSkeleton />
              </div>
            </div>
            {allowsTutor(pathname) ? <PendingTutorSidebar /> : null}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export function RootPending() {
  if (hostRole() !== 'site' && hasAppShellHint()) return <AppShellSkeleton />;
  return (
    <div data-page-frame className="flex min-h-dvh w-full flex-col items-center justify-center">
      <PageLoadingIndicator />
    </div>
  );
}

function AppToaster() {
  return (
    <Toaster
      position="bottom-center"
      style={{ fontFamily: 'inherit' }}
      toastOptions={{
        className: 'border border-border bg-background text-foreground shadow-md',
        descriptionClassName: 'text-muted-foreground',
      }}
      icons={{ success: null }}
    />
  );
}

export function RootLayout() {
  const role = hostRole();
  const missingPage = useRouterState({ select: (state) => state.matches[0]?._notFound === true });
  const { data: me } = useQuery({
    ...authQueryOptions(),
    enabled: role !== 'site' && !missingPage,
  });
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const normalizedPath = normalizePath(pathname);
  const isSignedOutPublicPath = isPublicPath(pathname) && me?.authRequired && !me.authenticated;
  if (
    role === 'site' ||
    missingPage ||
    normalizedPath === '/login' ||
    isPublicOnlyPath(pathname) ||
    isSignedOutPublicPath
  ) {
    return (
      <>
        <Outlet />
        <AppToaster />
      </>
    );
  }
  return <ApplicationShell me={me} pathname={pathname} />;
}

function ApplicationShell({ me, pathname }: { me: AuthPayload | undefined; pathname: string }) {
  const contentRef = useCapturePageLayout();
  const [learningActivity, setLearningActivity] = useState<LearningActivity | null>(null);
  const { sidebarOpen, updateSidebarOpen } = useAppSidebarOpenState();
  const isPaperReader = pathname.startsWith('/papers/');
  const isQuiz = pathname.startsWith('/quizzes/');
  return (
    <TooltipProvider>
      <SidebarProvider
        open={isQuiz ? false : sidebarOpen}
        onOpenChange={isQuiz ? () => undefined : updateSidebarOpen}
        disableKeyboardShortcut
      >
        <SkipToContent />
        <AppSidebar auth={me} learningActivity={learningActivity} />
        <SidebarInset
          className={isPaperReader ? 'h-dvh min-h-0 min-w-0 overflow-hidden' : 'min-w-0'}
        >
          <MobileAppHeader hidden={isQuiz} />
          <TutorContextProvider routeAllowed={allowsTutor(pathname)} pushSidebar={isPaperReader}>
            {!isQuiz && me?.demo ? (
              <div className="border-b border-border px-4 py-2 text-xs text-muted-foreground sm:px-6">
                Guest progress is linked to this browser. Clearing site data can make you lose
                access. Without a connected AI agent or account, the demo expires {me.demo.ttlHours}{' '}
                hours after you start.
                {me.googleSignIn ? (
                  <Link className="ml-3 underline underline-offset-2" to="/login">
                    Sign in to save your progress
                  </Link>
                ) : null}
              </div>
            ) : null}
            <div
              ref={contentRef}
              id="main-content"
              tabIndex={-1}
              data-page-frame
              className={pageFrameClassName(pathname)}
            >
              <LearningActivityContext.Provider value={setLearningActivity}>
                {me?.demo && me.firstCompletedLessonId ? (
                  <SaveProgressPrompt
                    key={me.firstCompletedLessonId}
                    lessonId={me.firstCompletedLessonId}
                  />
                ) : null}
                <Outlet />
              </LearningActivityContext.Provider>
            </div>
          </TutorContextProvider>
        </SidebarInset>
        {!isQuiz ? <AppToaster /> : null}
      </SidebarProvider>
    </TooltipProvider>
  );
}
