import { type SkillLevel, teachingMode } from '../api/skill-map.js';
import { localDateKey } from '../progress/xp.js';
import type { PlacementReviewStore } from '../store/placement-review-store.js';
import { applyEvidenceLevels, gaugeSkills, stampSkillLevels } from './gauge.js';
import {
  type SkillDiagnosticState,
  skillDiagnosticStateSchema,
  skillProbeSchema,
} from './schema.js';

const poorRating = new Set([1, 2]);

export function reviewedTopicAdjustment(
  diagnostics: readonly { state: SkillDiagnosticState }[],
  topicId: string,
): { level: SkillLevel; previousLevel?: SkillLevel | null } | null {
  const reviewed = diagnostics.filter((diagnostic) =>
    diagnostic.state.probes.some(
      (probe) =>
        probe.phase === 'review' &&
        probe.skillIds.some(
          (id) => diagnostic.state.skills.find((skill) => skill.id === id)?.topicId === topicId,
        ),
    ),
  );
  if (reviewed.length === 0) return null;
  const levels = reviewed.flatMap((diagnostic) =>
    gaugeSkills(diagnostic.state.skills, diagnostic.state.probes).flatMap((skill) =>
      skill.topicId === topicId && skill.level !== null ? [skill.level] : [],
    ),
  );
  if (levels.length === 0) return null;
  const level = Math.min(...levels) as SkillLevel;
  const change = reviewed.flatMap((diagnostic) =>
    (diagnostic.state.lastChanges ?? []).filter(
      (item) => diagnostic.state.skills.find((skill) => skill.id === item.id)?.topicId === topicId,
    ),
  )[0];
  const previous = change?.from;
  return {
    level,
    ...(previous !== undefined && previous !== level
      ? {
          previousLevel:
            previous !== null && previous >= 0 && previous <= 5 ? (previous as SkillLevel) : null,
        }
      : {}),
  };
}

/** A spaced review updates every saved skill linked to this topic. Again and Hard lower it by one. */
export async function applySpacedReview(
  store: PlacementReviewStore,
  userId: string,
  conceptId: string,
  rating: number,
  now: Date,
  timeZone = 'UTC',
) {
  const day = localDateKey(now, timeZone);
  const runs = await store.listDiagnosticRuns(userId, { status: 'completed' });
  for (const run of runs) {
    if (run.kind !== 'skill_map') continue;
    const parsed = skillDiagnosticStateSchema.safeParse(run.state);
    if (!parsed.success) continue;
    const skillIds = parsed.data.skills
      .filter((skill) => skill.topicId === conceptId)
      .map((skill) => skill.id);
    if (skillIds.length === 0) continue;
    const overlapsToday = (probe: (typeof parsed.data.probes)[number]) =>
      probe.phase === 'review' &&
      probe.on === day &&
      probe.skillIds.some((id) => skillIds.includes(id));
    const alreadyRecorded = parsed.data.probes.some(overlapsToday);
    if (alreadyRecorded && !poorRating.has(rating)) continue;
    const probe = skillProbeSchema.parse({
      skillIds,
      demonstrates: 4,
      result: poorRating.has(rating) ? 'incorrect' : 'correct',
      help: 'none',
      phase: 'review',
      spaced: true,
      on: day,
    });
    const priorProbes = parsed.data.probes.filter((item) => !overlapsToday(item));
    const bare = parsed.data.skills.map(({ id, label, topicId }) => ({
      id,
      label,
      ...(topicId ? { topicId } : {}),
    }));
    const base =
      alreadyRecorded || parsed.data.skills.some((skill) => skill.level === undefined)
        ? stampSkillLevels(bare, priorProbes)
        : parsed.data.skills;
    const before = gaugeSkills(parsed.data.skills, parsed.data.probes);
    const skills = applyEvidenceLevels(base, priorProbes, [probe]);
    const probes = retain(priorProbes, probe);
    const after = gaugeSkills(skills, probes);
    const lastChanges = after.flatMap((skill) => {
      const from = before.find((item) => item.id === skill.id)?.level ?? null;
      return from === skill.level
        ? []
        : [{ id: skill.id, label: skill.label, from, to: skill.level }];
    });
    await store.patchDiagnosticRun(userId, run.id, {
      state: {
        ...parsed.data,
        skills,
        probes,
        ...(lastChanges.length > 0 ? { lastChanges } : {}),
      },
      summary: { changes: lastChanges, teachingMode: teachingMode(after[0]?.level ?? null) },
    });
  }
}

function retain(
  existing: SkillDiagnosticState['probes'],
  probe: SkillDiagnosticState['probes'][number],
) {
  const diagnostic = existing.filter((item) => item.phase === 'diagnostic');
  const later = [...existing.filter((item) => item.phase !== 'diagnostic'), probe].slice(-30);
  return [...diagnostic, ...later];
}
