import type { EngineResult } from '@open-academy/engine';

const teachingGuidance = {
  explain: 'Explain first. Give a worked example before practice.',
  faded:
    'Ask the learner to finish a partial example and to say why or what happens next. If they are stuck or ask to be told, explain the missing part.',
  socratic:
    'Ask first and hold the answer. After a wrong answer, ask a sharper follow-up. If the learner is stuck or asks to be told, explain with a worked example.',
} as const;

const diagnosticGuidance =
  'Ask one unaided question at a time, starting easy. Stop probing and teach immediately if all answers are unknown or incorrect. Append the answer to the returned probes and call save_skill_diagnostic with the same diagnosticId, topic and full probes list.';

const teachingStartGuidance =
  'Show this skill map, then start with the top teachFirst skill using its teachingMode. Use the 0 to 5 scale. A rise needs two correct answers at that level or higher, including one unaided answer on a later day or in spaced review. Do not pause for another menu. For practice or review answers, call update_skill_evidence with this diagnosticId so the practice is saved to their skill map. A level rises only when this result says it changed.';

const practiceGuidance =
  'Briefly acknowledge the answer, note any level change this result reports, and continue with the top teachFirst skill using its teachingMode. For practice or review answers, call update_skill_evidence with this diagnosticId. Do not pause for another menu. A level rises only when this result says it changed.';

const bankedPracticeGuidance =
  'Briefly acknowledge the answer. Same-day practice is saved and waiting on a later-day or spaced review check to raise the level. Let the learner know their progress is banked, then move straight to the top teachFirst skill. For practice or review answers, call update_skill_evidence with this diagnosticId. Do not pause for another menu. A level rises only when this result says it changed.';

const courseGuidance =
  'Show this skill map and any level change. Follow each skill teachingMode, and if the learner wants Socratic tutoring ask first. If they are stuck or ask to be told, explain with a worked example. A level rises only after two demonstrated answers, including one unaided answer on a later day or in review. A poor review lowers a level by one.';

type SkillRow = {
  teachingMode?: string;
  teachingGuidance?: string;
  pendingLevel?: number;
  [key: string]: unknown;
};

type SkillMapBody = {
  kind?: string;
  complete?: boolean;
  teachNowSkillId?: string;
  phase?: string;
  guidance?: string;
  skills?: SkillRow[];
  changes?: Array<{ label?: string; from?: number | null; to?: number | null }>;
  [key: string]: unknown;
};

export function presentSkillMapForMcp(
  body: unknown,
  moment: 'save' | 'practice' | 'read' = 'read',
): unknown {
  if (!isSkillMap(body)) return body;
  return {
    ...body,
    skills: body.skills?.map(presentSkill),
    guidance: mcpGuidance(body, moment),
  };
}

export function presentSkillMapResult(
  result: EngineResult,
  moment: 'save' | 'practice' | 'read' = 'read',
): EngineResult {
  if (result.status >= 400) return result;
  return { ...result, body: presentSkillMapForMcp(result.body, moment) };
}

function presentSkill(skill: SkillRow): SkillRow {
  const mode = skill.teachingMode;
  if (mode !== 'explain' && mode !== 'faded' && mode !== 'socratic') return skill;
  return { ...skill, teachingMode: mode, teachingGuidance: teachingGuidance[mode] };
}

function mcpGuidance(body: SkillMapBody, moment: 'save' | 'practice' | 'read') {
  if (body.kind === 'empty') {
    return typeof body.guidance === 'string' && body.guidance
      ? body.guidance
      : 'No skill map is saved yet. Ask what the learner wants to study, then start a skill diagnostic or pick a course.';
  }
  if (body.kind === 'course') return courseGuidance;
  if (body.teachNowSkillId && body.guidance) return body.guidance;
  if (body.complete !== true) return diagnosticGuidance;
  if (body.skills?.length && body.skills.every((skill) => typeof skill.pendingLevel === 'number')) {
    return 'Practice is banked for every skill. If this is the same session, wrap up and suggest coming back another day. On a later day or at a spaced review, ask one unaided question at the pending level and save the answer with update_skill_evidence.';
  }
  const start = moment === 'practice' ? practiceGuidance : teachingStartGuidance;
  const changes = (body.changes ?? []).flatMap((change) => {
    if (!change.label) return [];
    return [`${change.label} went from ${score(change.from)} to ${score(change.to)}`];
  });
  if (changes.length > 0) return `${start} Level changes. ${changes.join('. ')}.`;
  if (moment === 'practice' && hasBankedPractice(body)) return bankedPracticeGuidance;
  return start;
}

function hasBankedPractice(body: SkillMapBody) {
  return (body.skills ?? []).some((skill) => typeof skill.pendingLevel === 'number');
}

function score(value: number | null | undefined) {
  return value === null || value === undefined ? 'unchecked' : `${value}/5`;
}

function isSkillMap(value: unknown): value is SkillMapBody {
  return value !== null && typeof value === 'object' && ('guidance' in value || 'skills' in value);
}
