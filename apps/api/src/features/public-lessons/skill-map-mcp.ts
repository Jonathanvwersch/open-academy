import type { EngineResult } from '@open-academy/engine';
import { type SkillLevel, skillBar } from '@open-academy/engine/api';
import {
  diagnosticStart,
  quickCommands,
  startingSkill,
  teachingLoop,
} from './socratic-guidance.js';
import { firstAction } from './starter-guidance.js';

export const teachingGuidance = {
  explain:
    'Introduce only genuinely new material in a few sentences, then ask one question and wait.',
  faded: 'Leave one step unfinished. Ask the learner to predict that step and wait.',
  socratic: 'Ask for a prediction or a reason and wait without giving away the answer.',
} as const;

const diagnosticGuidance = `${diagnosticStart} Ask one unaided question at a time and wait without teaching. Append the answer to the returned probes and call save_skill_diagnostic with the same diagnosticId, topic and full probes list.`;

const evidenceGuidance =
  'A rise needs two correct answers at that level or higher on independent checks, including one unaided answer on a later day or in spaced review. Require an edge case and a clear teach-back for Level 5.';

const teachingStartGuidance = `${startingSkill} Keep untested skills marked not checked. ${evidenceGuidance}`;

const practiceGuidance =
  'Briefly acknowledge the answer and show the map after any level change. Continue with the chosen skill or the top teachFirst skill using its teachingMode. Do not pause for another menu.';

const bankedPracticeGuidance =
  'Tell the learner their progress is banked until a later-day or spaced review check. Move to the top teachFirst skill using its teachingMode.';

const courseGuidance = `${startingSkill} ${teachingLoop} ${quickCommands} ${evidenceGuidance} A poor review lowers a level by one.`;

type SkillRow = {
  id: string;
  label: string;
  level: SkillLevel | null;
  teachingMode?: string;
  teachingGuidance?: string;
  pendingLevel?: number;
  [key: string]: unknown;
};

type SkillMapBody = {
  kind?: string;
  topic?: string;
  map?: string;
  teachFirst?: { id: string }[];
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
  const guidance = mcpGuidance(body, moment);
  return {
    ...body,
    ...(body.map &&
      body.topic &&
      body.skills?.length && {
        map: renderMap(body.topic, body.skills, body.teachNowSkillId ?? body.teachFirst?.[0]?.id),
      }),
    ...(body.teachNowSkillId &&
      'nextStep' in body && {
        nextStep: body.complete ? startingSkill : guidance,
      }),
    skills: body.skills?.map(presentSkill),
    guidance,
  };
}

function renderMap(topic: string, skills: SkillRow[], focus?: string) {
  const width = Math.max(...skills.map((skill) => skill.label.length));
  return [
    `Topic · ${topic}`,
    '0 unaware · 1 heard of it · 2 can follow along · 3 can do with help',
    '4 can do independently · 5 can teach it / handle edge cases',
    ...skills.map(({ id, label, level }) => {
      const current = id === focus ? '  <- current focus' : '';
      const independent = level !== null && level >= 4 ? '  * independent' : '';
      return `${label.padEnd(width)} [${skillBar(level)}]  ${score(level)}${current}${independent}`;
    }),
  ].join('\n');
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
    return (
      firstAction(body.topic === 'No skill map yet' ? undefined : body.topic) +
      ' Save a chat answer afterwards with save_skill_diagnostic and starterAnswer.'
    );
  }
  if (body.kind === 'course') return courseGuidance;
  if (body.teachNowSkillId && !body.complete) {
    return 'Stop the diagnostic. Call save_skill_diagnostic with this diagnosticId, topic and complete set to true without another probe.';
  }
  if (body.complete !== true) return diagnosticGuidance;
  if (
    !body.teachNowSkillId &&
    body.skills?.length &&
    body.skills.every((skill) => typeof skill.pendingLevel === 'number')
  ) {
    return 'Practice is banked for every skill. If this is the same session, wrap up and suggest coming back another day. On a later day or at a spaced review, ask one unaided question at the pending level and save the answer with update_skill_evidence.';
  }
  const start = moment === 'practice' ? practiceGuidance : teachingStartGuidance;
  const changes = (body.changes ?? []).flatMap((change) => {
    if (!change.label) return [];
    return [`${change.label} went from ${score(change.from)} to ${score(change.to)}`];
  });
  const banked =
    moment === 'practice' && !body.teachNowSkillId && !changes.length && hasBankedPractice(body);
  return [
    banked ? bankedPracticeGuidance : start,
    changes.length ? `Level changes. ${changes.join('. ')}.` : '',
    teachingLoop,
    quickCommands,
    'Save new practice and review answers with update_skill_evidence using this diagnosticId. Report only level changes returned by Academy.',
  ]
    .filter(Boolean)
    .join(' ');
}

function hasBankedPractice(body: SkillMapBody) {
  return (body.skills ?? []).some((skill) => typeof skill.pendingLevel === 'number');
}

function score(value: number | null | undefined) {
  return value === null || value === undefined ? 'not checked' : `${value}/5`;
}

function isSkillMap(value: unknown): value is SkillMapBody {
  return value !== null && typeof value === 'object' && ('guidance' in value || 'skills' in value);
}
