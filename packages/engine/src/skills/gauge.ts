import {
  formatSkillMap,
  SKILL_LEVEL_LABELS,
  type SkillLevel,
  type SkillMapRow,
  skillBar,
  skillLevelLabel,
  type TeachingMode,
  teachingGuidance,
  teachingMode,
} from '../api/skill-map.js';
import type { MasteryRecord } from '../memory/types.js';

export type { SkillLevel, SkillMapRow, TeachingMode };
export {
  formatSkillMap,
  SKILL_LEVEL_LABELS,
  skillBar,
  skillLevelLabel,
  teachingGuidance,
  teachingMode,
};
export type SkillProbeResult = 'correct' | 'incorrect' | 'unknown';
export type SkillProbeHelp = 'none' | 'hint' | 'explanation';

export interface SkillProbe {
  skillIds: string[];
  /** Level a correct unaided answer demonstrates. */
  demonstrates: Exclude<SkillLevel, 0>;
  result: SkillProbeResult;
  help: SkillProbeHelp;
  phase: 'diagnostic' | 'practice' | 'review';
  /** Local calendar day, YYYY-MM-DD. A later day can earn a raise. */
  on?: string;
  /** Spaced review, which can earn a raise without waiting for another day. */
  spaced?: boolean;
}

export interface SkillSpec {
  id: string;
  label: string;
  topicId?: string;
}

export interface GaugedSkill extends SkillSpec {
  level: SkillLevel | null;
  /** Highest earned practice award still waiting on a later-day or spaced check. */
  pendingLevel?: SkillLevel;
  labelText: string;
  teachingMode: TeachingMode;
  teachingGuidance: string;
}

function award(probe: SkillProbe): SkillLevel | null {
  if (probe.result !== 'correct') return null;
  const helpCap: SkillLevel = probe.help === 'explanation' ? 2 : probe.help === 'hint' ? 3 : 5;
  return Math.min(probe.demonstrates, helpCap) as SkillLevel;
}

/** Diagnostic questions are one sitting with no teaching, so a miss caps a higher success. */
function gaugeDiagnostic(probes: readonly SkillProbe[]): SkillLevel | null {
  if (probes.length === 0) return null;
  const awards = probes.flatMap((probe) => {
    const value = award(probe);
    return value === null ? [] : [value];
  });
  if (awards.length === 0) return probes.every((probe) => probe.result === 'unknown') ? 0 : 1;
  const maxAward = Math.max(...awards);
  const caps = probes
    .filter(
      (probe) =>
        probe.result !== 'correct' && probe.help === 'none' && probe.demonstrates <= maxAward,
    )
    .map((probe) => probe.demonstrates);
  if (caps.length === 0) return maxAward as SkillLevel;
  const ceiling = Math.min(...caps);
  const surviving = awards.filter((value) => value < ceiling);
  if (surviving.length > 0) return Math.max(...surviving) as SkillLevel;
  return Math.max(0, ceiling - 1) as SkillLevel;
}

interface EarnedSuccess {
  award: SkillLevel;
  unaided: boolean;
  on?: string;
  spaced: boolean;
}

function isDelayed(success: EarnedSuccess, supporting: readonly EarnedSuccess[]): boolean {
  if (!success.unaided) return false;
  if (success.spaced) return true;
  const day = success.on;
  if (!day) return false;
  return supporting.some((other) => other.on !== undefined && other.on < day);
}

/** A raise needs two correct awards at the new level, one of them unaided and delayed. */
function applyEarned(level: SkillLevel | null, probe: SkillProbe, successes: EarnedSuccess[]) {
  const value = award(probe);
  if (value !== null) {
    const success = {
      award: value,
      unaided: probe.help === 'none',
      on: probe.on,
      spaced: countsAsSpaced(probe),
    };
    successes.push(success);
    if (level !== null && value <= level) return level;
    const supporting = successes.filter((item) => item.award >= value);
    const delayed = supporting.some((item) => isDelayed(item, supporting));
    if (supporting.length >= 2 && delayed) return value;
    return level;
  }
  if (probe.help !== 'none') return level;
  if (level === null) return probe.result === 'unknown' ? 0 : 1;
  if (probe.phase === 'review' || probe.demonstrates <= level) {
    return Math.max(0, level - 1) as SkillLevel;
  }
  return level;
}

function countsAsSpaced(probe: SkillProbe): boolean {
  return probe.spaced === true || probe.phase === 'review';
}

function collectSuccesses(probes: readonly SkillProbe[]): EarnedSuccess[] {
  const successes: EarnedSuccess[] = [];
  for (const probe of probes) {
    if (probe.phase === 'diagnostic') continue;
    const value = award(probe);
    if (value === null) continue;
    successes.push({
      award: value,
      unaided: probe.help === 'none',
      on: probe.on,
      spaced: countsAsSpaced(probe),
    });
  }
  return successes;
}

export function applyEvidenceLevels(
  skills: readonly (SkillSpec & { level?: number | null })[],
  priorProbes: readonly SkillProbe[],
  incoming: readonly SkillProbe[],
) {
  return skills.map((skill) => {
    const prior = priorProbes.filter((probe) => probe.skillIds.includes(skill.id));
    const added = incoming.filter((probe) => probe.skillIds.includes(skill.id));
    const baseline = skill.level === undefined ? gaugeProbes(prior) : asStoredLevel(skill.level);
    return {
      id: skill.id,
      label: skill.label,
      ...(skill.topicId ? { topicId: skill.topicId } : {}),
      level: advanceSkillLevel(baseline, prior, added),
    };
  });
}

/** Apply new answers on top of a stored level, keeping earlier successes as evidence. */
export function advanceSkillLevel(
  level: SkillLevel | null,
  prior: readonly SkillProbe[],
  incoming: readonly SkillProbe[],
): SkillLevel | null {
  const successes = collectSuccesses(prior);
  return incoming.reduce((current, probe) => applyEarned(current, probe, successes), level);
}

export function gaugeProbes(probes: readonly SkillProbe[]): SkillLevel | null {
  const diagnostic = probes.filter((probe) => probe.phase === 'diagnostic');
  const later = probes.filter((probe) => probe.phase !== 'diagnostic');
  const successes: EarnedSuccess[] = [];
  return later.reduce<SkillLevel | null>(
    (level, probe) => applyEarned(level, probe, successes),
    gaugeDiagnostic(diagnostic),
  );
}

function asStoredLevel(value: number | null): SkillLevel | null {
  if (value === null || value < 0 || value > 5) return null;
  return value as SkillLevel;
}

export function gaugeSkills(
  skills: readonly (SkillSpec & { level?: number | null })[],
  probes: readonly SkillProbe[],
): GaugedSkill[] {
  return skills.map((skill) => {
    const skillProbes = probes.filter((probe) => probe.skillIds.includes(skill.id));
    const level = skill.level !== undefined ? asStoredLevel(skill.level) : gaugeProbes(skillProbes);
    const pending = pendingAward(level, skillProbes);
    const mode = teachingMode(level);
    const { pendingLevel: _stalePending, ...base } = skill as typeof skill & {
      pendingLevel?: SkillLevel;
    };
    return {
      ...base,
      level,
      ...(pending === undefined ? {} : { pendingLevel: pending }),
      labelText: level === null ? 'not checked' : skillLevelLabel(level),
      teachingMode: mode,
      teachingGuidance: teachingGuidance(mode),
    };
  });
}

/** Highest non-diagnostic award still above the current level, waiting on a delayed check. */
function pendingAward(
  level: SkillLevel | null,
  probes: readonly SkillProbe[],
): SkillLevel | undefined {
  let highest: SkillLevel | undefined;
  for (const probe of probes) {
    if (probe.phase === 'diagnostic') continue;
    const value = award(probe);
    if (value === null) continue;
    if (highest === undefined || value > highest) highest = value;
  }
  if (highest === undefined) return undefined;
  if (level !== null && highest <= level) return undefined;
  return highest;
}

/** Recompute levels from the full probe list and store them on each sub-skill. */
export function stampSkillLevels(skills: readonly SkillSpec[], probes: readonly SkillProbe[]) {
  return gaugeSkills(
    skills.map(({ id, label, topicId }) => ({
      id,
      label,
      ...(topicId ? { topicId } : {}),
    })),
    probes,
  ).map(({ id, label, topicId, level }) => ({
    id,
    label,
    ...(topicId ? { topicId } : {}),
    level,
  }));
}

export function skillMapText(
  topic: string,
  skills: readonly { label: string; level: SkillLevel | null }[],
): string {
  return formatSkillMap(
    topic,
    skills.map((skill) => ({ label: skill.label, level: skill.level })),
  );
}

export function teachFirst<T extends { level: SkillLevel | null; pendingLevel?: SkillLevel }>(
  skills: readonly T[],
): T[] {
  return skills
    .map((skill, index) => ({ skill, index }))
    .sort((left, right) => {
      const leftBanked = left.skill.pendingLevel === undefined ? 0 : 1;
      const rightBanked = right.skill.pendingLevel === undefined ? 0 : 1;
      const leftLevel = left.skill.level ?? 6;
      const rightLevel = right.skill.level ?? 6;
      return leftBanked - rightBanked || leftLevel - rightLevel || left.index - right.index;
    })
    .map(({ skill }) => skill);
}

export function startingKnowledge(
  topic: string,
  skills: readonly { label: string; level: SkillLevel | null }[],
): string {
  const strong = skills.filter((skill) => skill.level !== null && skill.level >= 4);
  const weak = skills.filter((skill) => skill.level !== null && skill.level < 4);
  const unchecked = skills.filter((skill) => skill.level === null);
  const parts = [`Starting knowledge for ${topic}.`];
  if (strong.length > 0) {
    parts.push(
      `Already strong, so go light or skip: ${strong
        .map((skill) => `${skill.label} (${skill.level}/5)`)
        .join(', ')}.`,
    );
  }
  if (weak.length > 0) {
    parts.push(
      `Teach these: ${weak.map((skill) => `${skill.label} (${skill.level}/5)`).join(', ')}.`,
    );
  }
  if (unchecked.length > 0) {
    parts.push(`Not checked: ${unchecked.map((skill) => skill.label).join(', ')}.`);
  }
  if (strong.length === 0 && weak.length === 0 && unchecked.length === 0) {
    parts.push('No sub-skills were recorded.');
  }
  return parts.join(' ');
}

function applySnapshot(level: SkillLevel | null, probe: SkillProbe): SkillLevel | null {
  const value = award(probe);
  if (value !== null) return level === null ? value : (Math.max(level, value) as SkillLevel);
  if (probe.help !== 'none') return level;
  if (level === null) return probe.result === 'unknown' ? 0 : 1;
  if (probe.demonstrates <= level) {
    return Math.min(level, Math.max(0, probe.demonstrates - 1)) as SkillLevel;
  }
  return level;
}

/** Course mastery keeps the snapshot gauge. Earned raises apply only to the skill map. */
function gaugeSnapshot(probes: readonly SkillProbe[]): SkillLevel | null {
  const diagnostic = probes.filter((probe) => probe.phase === 'diagnostic');
  const later = probes.filter((probe) => probe.phase !== 'diagnostic');
  return later.reduce<SkillLevel | null>(
    (level, probe) => applySnapshot(level, probe),
    gaugeDiagnostic(diagnostic),
  );
}

function masteryProbe(attempt: MasteryRecord['attempts'][number]): SkillProbe {
  const independent = attempt.independent;
  const helped = attempt.hintsUsed > 0 || !independent;
  return {
    skillIds: ['topic'],
    demonstrates: independent ? 4 : helped ? 3 : 2,
    result: attempt.correct >= 1 ? 'correct' : 'incorrect',
    help: attempt.hintsUsed > 0 || (!independent && attempt.correct >= 1) ? 'hint' : 'none',
    phase: attempt.mode === 'diagnostic' ? 'diagnostic' : 'practice',
  };
}

export function masterySkillLevel(record: MasteryRecord): SkillLevel | null {
  if (record.attempts.length > 0) return gaugeSnapshot(record.attempts.map(masteryProbe));
  if (record.state === 'introduced') return 1;
  if (record.state === 'assisted') return 3;
  if (record.state === 'independent' || record.state === 'retained') return 4;
  return null;
}

export function topicSkillLevel(
  records: readonly MasteryRecord[],
  dimensions: readonly string[],
): SkillLevel | null {
  if (dimensions.length === 0) return null;
  const levels = dimensions.map((dimension) => {
    const record = records.find((item) => item.dimension === dimension);
    return record ? masterySkillLevel(record) : null;
  });
  const assessed = levels.filter((level): level is SkillLevel => level !== null);
  if (assessed.length === 0) return null;
  const weakest = Math.min(...assessed) as SkillLevel;
  if (assessed.length < dimensions.length) return Math.min(weakest, 2) as SkillLevel;
  return weakest;
}
