export const PUBLIC_PATHS = {
  home: '/',
  about: '/about',
  privacy: '/privacy-policy',
  build: '/build',
  docs: '/docs',
  connect: '/docs/connect',
  buildGuide: '/docs/build',
  localGuide: '/docs/local',
  ai: '/ai',
  aiCourses: '/ai/courses',
  aiDemo: '/ai/demo',
  demo: '/demo',
  catalog: '/courses',
  courses: '/courses',
  howItWorks: '/how-it-works',
} as const;

export function normalizePath(pathname: string) {
  return pathname !== '/' && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export function isPublicOnlyPath(pathname: string) {
  const path = normalizePath(pathname);
  return (
    path === PUBLIC_PATHS.about ||
    path === PUBLIC_PATHS.privacy ||
    path === PUBLIC_PATHS.ai ||
    path === PUBLIC_PATHS.build ||
    path === PUBLIC_PATHS.docs ||
    path === PUBLIC_PATHS.connect ||
    path === PUBLIC_PATHS.buildGuide ||
    path === PUBLIC_PATHS.localGuide ||
    path === PUBLIC_PATHS.aiCourses ||
    path === PUBLIC_PATHS.aiDemo ||
    path === '/catalog' ||
    path === PUBLIC_PATHS.howItWorks
  );
}

export function isPublicPath(pathname: string) {
  const normalizedPath = normalizePath(pathname);
  return (
    normalizedPath === '/catalog' ||
    Object.values(PUBLIC_PATHS).some((path) => path === normalizedPath)
  );
}
