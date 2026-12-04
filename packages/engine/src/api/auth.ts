export interface AuthPayload {
  authenticated: boolean;
  googleSignIn?: boolean;
  firstCompletedLessonId?: string;
  authRequired: boolean;
  demo: { ttlHours: number } | null;
}
