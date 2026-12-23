import { presentSkillDiagnostic } from '@open-academy/engine';
import { and, eq, inArray } from 'drizzle-orm';
import type { z } from 'zod';
import type { Database } from '../../db/client.js';
import { diagnosticRuns } from '../../db/schema.js';
import { type privateLesson, skillMapSnapshot } from './schemas.js';

export async function skillDiagnostics(db: Database, userId: string, ids: string[]) {
  const runs = await db
    .select()
    .from(diagnosticRuns)
    .where(
      and(
        eq(diagnosticRuns.userId, userId),
        eq(diagnosticRuns.kind, 'skill_map'),
        inArray(diagnosticRuns.id, ids),
      ),
    );
  return new Map(
    runs.flatMap((run) => {
      const view = presentSkillDiagnostic(run.state, run.id);
      return view ? [[run.id, { run, view }] as const] : [];
    }),
  );
}

export async function refreshSeriesSkills(
  db: Database,
  userId: string,
  lessons: { lesson: z.infer<typeof privateLesson> }[],
) {
  const ids = new Set(
    lessons.flatMap(({ lesson }) => (lesson.diagnosticId ? [lesson.diagnosticId] : [])),
  );
  if (!ids.size) return;
  const diagnostics = await skillDiagnostics(db, userId, [...ids]);
  for (const { lesson } of lessons) {
    const fresh = lesson.diagnosticId && diagnostics.get(lesson.diagnosticId);
    if (fresh) lesson.skillMap = snapshot(fresh.view);
  }
}

export function snapshot(view: NonNullable<ReturnType<typeof presentSkillDiagnostic>>) {
  return skillMapSnapshot.parse({
    diagnosticId: view.diagnosticId,
    topic: view.topic,
    map: view.map,
    skills: view.skills.map((skill) => ({
      id: skill.id,
      label: skill.label,
      level: skill.level,
      ...(skill.topicId ? { topicId: skill.topicId } : {}),
    })),
  });
}
