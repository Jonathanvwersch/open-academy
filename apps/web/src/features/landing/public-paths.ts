export const PUBLIC_PATHS = {
  home: '/',
  build: '/build',
  ai: '/ai',
  aiCourses: '/ai/courses',
  aiDemo: '/ai/demo',
  catalog: '/catalog',
  courses: '/courses',
  howItWorks: '/how-it-works',
} as const;

export function normalizePath(pathname: string) {
  return pathname !== '/' && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export function isPublicOnlyPath(pathname: string) {
  const path = normalizePath(pathname);
  return (
    path === PUBLIC_PATHS.ai ||
    path === PUBLIC_PATHS.build ||
    path === PUBLIC_PATHS.aiCourses ||
    path === PUBLIC_PATHS.aiDemo ||
    path === PUBLIC_PATHS.catalog ||
    path === PUBLIC_PATHS.howItWorks
  );
}

export function isPublicPath(pathname: string) {
  const normalizedPath = normalizePath(pathname);
  return Object.values(PUBLIC_PATHS).some((path) => path === normalizedPath);
}
