import { and, desc, eq, notExists, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { courseEnrollments, topicInterests } from '../../db/schema.js';

export function interestTopic(query: string) {
  const topic = query.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (!/\p{L}/u.test(topic) || /[\p{Cc}\p{Cf}]/u.test(topic)) return;
  if (/^(?:test|asdf|qwerty|none|null|undefined|n\/a|(.)\1{2,})$/iu.test(topic)) return;
  return topic;
}

export function learnerTopicInterests(db: Database, userId: string) {
  return {
    async remember(query: string) {
      const topic = interestTopic(query);
      if (!topic) return;
      await db
        .insert(topicInterests)
        .values({ userId, topicKey: topic.toLowerCase(), topic })
        .onConflictDoUpdate({
          target: [topicInterests.userId, topicInterests.topicKey],
          set: { topic, searchedAt: sql`now()` },
        });
    },
    async suggestion() {
      const enrollment = db
        .select({ id: courseEnrollments.courseId })
        .from(courseEnrollments)
        .where(eq(courseEnrollments.userId, userId));
      const [interest] = await db
        .select({ topic: topicInterests.topic })
        .from(topicInterests)
        .where(and(eq(topicInterests.userId, userId), notExists(enrollment)))
        .orderBy(desc(topicInterests.searchedAt))
        .limit(1);
      if (!interest) return;
      return `The learner searched for ${JSON.stringify(interest.topic)}. Ask if they’d like to try a quick Socratic chat on that topic, then start with one question about what they already know.`;
    },
  };
}
