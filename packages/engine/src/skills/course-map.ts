import type { ContentIndex } from '../course/types.js';
import { courseFoundations } from '../graph/prerequisites.js';
import type { PlacementReviewStore } from '../store/placement-review-store.js';
import { SkillDiagnosticError } from './errors.js';
import {
  gaugeSkills,
  type SkillLevel,
  skillLevelLabel,
  skillMapText,
  startingKnowledge,
  teachFirst,
  teachingGuidance,
  teachingMode,
  topicSkillLevel,
} from './gauge.js';
import type { SkillMapPayload, SkillMapSkill } from './payload.js';
import { type SkillDiagnosticState, skillDiagnosticStateSchema } from './schema.js';

export async function courseSkillMap(
  store: PlacementReviewStore,
  userId: string,
  content: ContentIndex,
  courseId: string,
): Promise<SkillMapPayload> {
  const course = content.coursesById.get(courseId);
  if (!course) {
    throw new SkillDiagnosticError('Course not found. Use list_courses to find a course ID.');
  }
  const [records, diagnostics] = await Promise.all([
    store.listMastery(userId),
    completedDiagnostics(store, userId),
  ]);
  const topicIds = [
    ...course.units.flatMap((unit) => unit.concepts),
    ...courseFoundations(content, course.id).map((concept) => concept.id),
  ];
  const seen = new Set<string>();
  const skills: SkillMapSkill[] = [];
  for (const topicId of topicIds) {
    if (seen.has(topicId)) continue;
    seen.add(topicId);
    const concept = content.conceptsById.get(topicId);
    if (!concept || concept.status === 'stub') continue;
    const level = mergedTopicLevel(records, concept.dimensions, diagnostics, topicId);
    if (level === null) continue;
    const mode = teachingMode(level);
    const change = diagnostics.flatMap((diagnostic) =>
      (diagnostic.state.lastChanges ?? []).filter(
        (item) =>
          diagnostic.state.skills.find((skill) => skill.id === item.id)?.topicId === topicId,
      ),
    )[0];
    skills.push({
      id: topicId,
      label: concept.title,
      level,
      labelText: skillLevelLabel(level),
      teachingMode: mode,
      teachingGuidance: teachingGuidance(mode),
      ...(change && change.from !== level ? { previousLevel: asLevel(change.from) } : {}),
    });
  }
  const gauged = skills.map((skill) => ({
    id: skill.id,
    label: skill.label,
    level: skill.level,
    labelText: skill.labelText,
    teachingMode: skill.teachingMode,
    teachingGuidance: skill.teachingGuidance,
  }));
  return {
    kind: 'course',
    courseId,
    topic: course.title,
    map: skills.length ? skillMapText(course.title, gauged) : '',
    skills,
    teachFirst: teachFirst(gauged).map(({ id, label, level }) => ({ id, label, level })),
    startingKnowledge: startingKnowledge(course.title, gauged),
    guidance:
      'Show this skill map and any level change. Follow each skill’s teachingMode. A level rises only after two demonstrated answers, including one unaided answer on a later day or in review. A poor review lowers a level by one.',
  };
}

export function asLevel(value: number | null): SkillLevel | null {
  if (value === null || value < 0 || value > 5) return null;
  return value as SkillLevel;
}

export async function completedDiagnostics(store: PlacementReviewStore, userId: string) {
  const runs = await store.listDiagnosticRuns(userId, { status: 'completed' });
  return runs.flatMap((run) => {
    if (run.kind !== 'skill_map') return [];
    const state = skillDiagnosticStateSchema.safeParse(run.state);
    return state.success ? [{ id: run.id, state: state.data }] : [];
  });
}

function mergedTopicLevel(
  records: Awaited<ReturnType<PlacementReviewStore['listMastery']>>,
  dimensions: readonly string[],
  diagnostics: readonly { id: string; state: SkillDiagnosticState }[],
  topicId: string,
): SkillLevel | null {
  const mastery = topicSkillLevel(
    records.filter((record) => record.conceptId === topicId),
    dimensions,
  );
  const matched = diagnostics.flatMap((diagnostic) =>
    gaugeSkills(diagnostic.state.skills, diagnostic.state.probes).flatMap((skill) =>
      skill.topicId === topicId && skill.level !== null ? [skill] : [],
    ),
  );
  const diagnostic =
    matched.length > 0
      ? (Math.min(...matched.map((skill) => skill.level ?? 0)) as SkillLevel)
      : null;
  const reviewed = diagnostics.some((diagnostic) =>
    diagnostic.state.probes.some(
      (probe) =>
        probe.phase === 'review' &&
        probe.skillIds.some(
          (id) => diagnostic.state.skills.find((skill) => skill.id === id)?.topicId === topicId,
        ),
    ),
  );
  if (reviewed && diagnostic !== null) return diagnostic;
  if (mastery === null) return diagnostic;
  if (diagnostic === 5 && mastery >= 4) return 5;
  return mastery;
}
