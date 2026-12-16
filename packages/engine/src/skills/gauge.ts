import {
  formatSkillMap,
  SKILL_LEVEL_LABELS,
  type SkillLevel,
  type SkillMapRow,
  skillBar,
  skillLevelLabel,
} from '../api/skill-map.js';
import type { MasteryRecord } from '../memory/types.js';

export type { SkillLevel, SkillMapRow };
export { formatSkillMap, SKILL_LEVEL_LABELS, skillBar, skillLevelLabel };
export type SkillProbeResult = 'correct' | 'incorrect' | 'unknown';
export type SkillProbeHelp = 'none' | 'hint' | 'explanation';

export interface SkillProbe {
  skillIds: string[];
  /** Level a correct unaided answer demonstrates. */
  demonstrates: Exclude<SkillLevel, 0>;
  result: SkillProbeResult;
  help: SkillProbeHelp;
  phase: 'diagnostic' | 'practice';
}

export interface SkillSpec {
  id: string;
  label: string;
  topicId?: string;
}

export interface GaugedSkill extends SkillSpec {
  level: SkillLevel | null;
  labelText: string;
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

function applyPractice(level: SkillLevel | null, probe: SkillProbe): SkillLevel | null {
  const value = award(probe);
  if (value !== null) return level === null ? value : (Math.max(level, value) as SkillLevel);
  if (probe.help !== 'none') return level;
  if (level === null) return probe.result === 'unknown' ? 0 : 1;
  if (probe.demonstrates <= level) {
    return Math.min(level, Math.max(0, probe.demonstrates - 1)) as SkillLevel;
  }
  return level;
}

export function gaugeProbes(probes: readonly SkillProbe[]): SkillLevel | null {
  const diagnostic = probes.filter((probe) => probe.phase === 'diagnostic');
  const practice = probes.filter((probe) => probe.phase === 'practice');
  return practice.reduce<SkillLevel | null>(
    (level, probe) => applyPractice(level, probe),
    gaugeDiagnostic(diagnostic),
  );
}

export function gaugeSkills(
  skills: readonly SkillSpec[],
  probes: readonly SkillProbe[],
): GaugedSkill[] {
  return skills.map((skill) => {
    const level = gaugeProbes(probes.filter((probe) => probe.skillIds.includes(skill.id)));
    return {
      ...skill,
      level,
      labelText: level === null ? 'not checked' : skillLevelLabel(level),
    };
  });
}

export function skillMapText(topic: string, skills: readonly GaugedSkill[]): string {
  return formatSkillMap(
    topic,
    skills.map((skill) => ({ label: skill.label, level: skill.level })),
  );
}

export function teachFirst(skills: readonly GaugedSkill[]): GaugedSkill[] {
  return skills
    .map((skill, index) => ({ skill, index }))
    .sort((left, right) => {
      const leftLevel = left.skill.level ?? 6;
      const rightLevel = right.skill.level ?? 6;
      return leftLevel - rightLevel || left.index - right.index;
    })
    .map(({ skill }) => skill);
}

export function startingKnowledge(topic: string, skills: readonly GaugedSkill[]): string {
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
  if (record.attempts.length > 0) return gaugeProbes(record.attempts.map(masteryProbe));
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
