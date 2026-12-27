import type { Session, SessionStore } from '../store/session-store.js';

export async function scheduledStudySession(
  store: SessionStore,
  userId: string,
  localDay?: { date: string; timeZone: string },
) {
  const sessions = await store.listSessions(userId, { status: 'active', mcpOnly: true, localDay });
  return sessions.find((session) => !separateStudyPlan(session));
}

export function separateStudyPlan(session: Session) {
  const plan = session.plan as {
    standaloneTopic?: string;
    requestedReviews?: boolean;
    quizFollowUp?: string;
  };
  return Boolean(plan?.standaloneTopic || plan?.requestedReviews || plan?.quizFollowUp);
}
