export interface AuthPayload {
  authenticated: boolean;
  account?: { displayName: string; email: string | null };
  googleSignIn?: boolean;
  firstCompletedLessonId?: string;
  authRequired: boolean;
  demo: { ttlHours: number } | null;
}
