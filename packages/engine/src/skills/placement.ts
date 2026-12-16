import type { ContentIndex } from '../course/types.js';
import { courseFoundations } from '../graph/prerequisites.js';
import type { PlacementState } from '../placement/placement.js';
import {
  formatSkillMap,
  gaugeProbes,
  gaugeSkills,
  type SkillLevel,
  type SkillProbe,
} from './gauge.js';
import type { SkillDiagnosticState } from './schema.js';

export interface SkillSeed {
  topicId: string;
  level: SkillLevel;
  diagnosticId: string;
}

export function skillSeeds(
  diagnostics: readonly { id: string; state: SkillDiagnosticState }[],
  courseTopicIds: ReadonlySet<string>,
): SkillSeed[] {
  const storedByTopic = new Map<string, { diagnosticId: string; levels: SkillLevel[] }>();
  const probesByTopic = new Map<string, { diagnosticId: string; probes: SkillProbe[] }>();
  for (const diagnostic of diagnostics) {
    for (const skill of diagnostic.state.skills) {
      const linkedTopic = skill.topicId;
      if (!linkedTopic || !courseTopicIds.has(linkedTopic)) continue;
      if (skill.level !== undefined) {
        const current = storedByTopic.get(linkedTopic) ?? {
          diagnosticId: diagnostic.id,
          levels: [],
        };
        if (skill.level !== null && skill.level >= 0 && skill.level <= 5) {
          current.levels.push(skill.level as SkillLevel);
        }
        storedByTopic.set(linkedTopic, current);
        continue;
      }
      const probes = diagnostic.state.probes
        .filter((probe) => probe.skillIds.includes(skill.id))
        .map((probe) => ({ ...probe, skillIds: [linkedTopic] }));
      const current = probesByTopic.get(linkedTopic);
      probesByTopic.set(linkedTopic, {
        diagnosticId: diagnostic.id,
        probes: [...(current?.probes ?? []), ...probes],
      });
    }
  }
  const seeds: SkillSeed[] = [];
  for (const [topicId, group] of storedByTopic) {
    if (group.levels.length === 0) continue;
    seeds.push({
      topicId,
      level: Math.min(...group.levels) as SkillLevel,
      diagnosticId: group.diagnosticId,
    });
  }
  for (const [topicId, group] of probesByTopic) {
    if (storedByTopic.has(topicId)) continue;
    const level = gaugeProbes(group.probes);
    if (level === null) continue;
    seeds.push({ topicId, level, diagnosticId: group.diagnosticId });
  }
  for (const diagnostic of diagnostics) {
    const gauged = gaugeSkills(diagnostic.state.skills, diagnostic.state.probes);
    const ready =
      gauged.length > 0 && gauged.every((skill) => skill.level !== null && skill.level >= 4);
    if (!ready) continue;
    for (const link of diagnostic.state.topicLinks ?? []) {
      if (!courseTopicIds.has(link.topicId) || seeds.some((seed) => seed.topicId === link.topicId))
        continue;
      seeds.push({ topicId: link.topicId, level: 4, diagnosticId: diagnostic.id });
    }
  }
  return seeds;
}

export function applySkillSeed(state: PlacementState, seeds: readonly SkillSeed[]): PlacementState {
  const known = new Set(state.known);
  const unknown = new Set(state.unknown);
  const answered = new Set(state.answers.map((answer) => answer.conceptId));
  const answers = [...state.answers];
  const skillLevels = { ...(state.skillLevels ?? {}) };
  for (const seed of seeds) {
    if (known.has(seed.topicId) || unknown.has(seed.topicId) || answered.has(seed.topicId))
      continue;
    skillLevels[seed.topicId] = seed.level;
    if (seed.level >= 4) {
      known.add(seed.topicId);
      answers.push({
        conceptId: seed.topicId,
        exerciseId: `skill-diagnostic:${seed.diagnosticId}:${seed.topicId}`,
        correct: true,
        source: 'skill_diagnostic',
      });
    } else {
      unknown.add(seed.topicId);
    }
  }
  return {
    ...state,
    known: [...known],
    unknown: [...unknown],
    answers,
    ...(Object.keys(skillLevels).length > 0 ? { skillLevels } : {}),
  };
}

export interface PlacementSkillRow {
  id: string;
  label: string;
  level: SkillLevel | null;
  note?: string;
}

export function placementSkillRows(
  state: PlacementState,
  content: ContentIndex,
): PlacementSkillRow[] {
  const course = content.coursesById.get(state.courseId);
  if (!course) return [];
  const ordered = [
    ...course.units.flatMap((unit) => unit.concepts),
    ...courseFoundations(content, course.id).map((concept) => concept.id),
  ];
  const seen = new Set<string>();
  const rows: PlacementSkillRow[] = [];
  for (const conceptId of ordered) {
    if (seen.has(conceptId)) continue;
    seen.add(conceptId);
    const row = placementSkillRow(state, conceptId);
    if (!row) continue;
    const concept = content.conceptsById.get(conceptId);
    rows.push({ id: conceptId, label: concept?.title ?? conceptId, ...row });
  }
  return rows;
}

function placementSkillRow(
  state: PlacementState,
  conceptId: string,
): { level: SkillLevel | null; note?: string } | null {
  const answer = state.answers.find(
    (item) => item.conceptId === conceptId && item.source !== 'skill_diagnostic',
  );
  if (answer) {
    if (answer.correct) return { level: 4 };
    return { level: answer.dontKnow ? 0 : 1 };
  }
  const seeded = state.skillLevels?.[conceptId];
  if (seeded !== undefined) return { level: seeded };
  if (state.known.includes(conceptId)) return { level: null, note: 'inferred' };
  if (state.unknown.includes(conceptId)) return { level: 0 };
  return null;
}

export function placementSkillMap(state: PlacementState, content: ContentIndex) {
  const skills = placementSkillRows(state, content);
  const title = content.coursesById.get(state.courseId)?.title ?? state.courseId;
  return {
    skills,
    skillMap: skills.length
      ? formatSkillMap(
          title,
          skills.map((skill) => ({ label: skill.label, level: skill.level, note: skill.note })),
        )
      : '',
  };
}
