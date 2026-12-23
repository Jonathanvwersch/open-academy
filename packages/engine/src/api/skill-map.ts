export const SKILL_LEVEL_LABELS = [
  'unaware',
  'heard of it',
  'can follow along',
  'can do with help',
  'can do independently',
  'can teach it',
] as const;

export type SkillLevel = 0 | 1 | 2 | 3 | 4 | 5;
export type TeachingMode = 'explain' | 'faded' | 'socratic';

export function teachingMode(level: SkillLevel | null): TeachingMode {
  if (level !== null && level >= 4) return 'socratic';
  if (level === 3) return 'faded';
  return 'explain';
}

export function teachingGuidance(mode: TeachingMode): string {
  if (mode === 'socratic') {
    return 'Question first. Hold back the answer and ask a probing question. After a wrong answer, ask a sharper follow-up instead of giving the answer. If the learner asks to be told, explain directly.';
  }
  if (mode === 'faded') {
    return 'Use a partially worked example and let the learner finish the remaining steps. Ask why and what happens next. Explain only the part they cannot complete.';
  }
  return 'Explain first. Give a worked example, then practice.';
}

export interface SkillMapRow {
  label: string;
  level: SkillLevel | null;
  note?: string;
}

const full = '\u2588';
const light = '\u2591';

export function skillLevelLabel(level: SkillLevel): string {
  return SKILL_LEVEL_LABELS[level];
}

export function skillBar(level: SkillLevel | null): string {
  const filled = level === null ? 0 : level * 2;
  return `${full.repeat(filled)}${light.repeat(10 - filled)}`;
}

export function formatSkillMap(topic: string, rows: readonly SkillMapRow[]): string {
  const width = Math.max(1, ...rows.map((row) => row.label.length));
  const lines = rows.map((row) => {
    const score =
      row.level === null
        ? (row.note ?? 'not checked')
        : `${row.level}/5 ${skillLevelLabel(row.level)}`;
    return `${row.label.padEnd(width)} [${skillBar(row.level)}] ${score}`;
  });
  return [
    `Topic · ${topic}`,
    SKILL_LEVEL_LABELS.map((label, level) => `${level} ${label}`).join(' · '),
    ...lines,
  ].join('\n');
}
