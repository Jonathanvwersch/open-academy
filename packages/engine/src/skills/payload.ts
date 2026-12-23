import type { GaugedSkill, SkillLevel, SkillProbe } from './gauge.js';

export interface SkillLevelChange {
  id: string;
  label: string;
  from: SkillLevel | null;
  to: SkillLevel | null;
}

export interface SkillMapSkill {
  id: string;
  label: string;
  level: SkillLevel | null;
  pendingLevel?: SkillLevel;
  labelText: string;
  teachingMode: GaugedSkill['teachingMode'];
  teachingGuidance: string;
  topicId?: string;
  note?: string;
  previousLevel?: SkillLevel | null;
}

export interface SkillMapPayload {
  kind: 'diagnostic' | 'course' | 'empty';
  diagnosticId?: string;
  topic: string;
  courseId?: string;
  phase?: 'diagnostic' | 'teaching';
  complete?: boolean;
  map: string;
  skills: SkillMapSkill[];
  teachFirst: Array<{ id: string; label: string; level: SkillLevel | null }>;
  startingKnowledge: string;
  teachNowSkillId?: string;
  questionsAsked?: number;
  probes?: Pick<SkillProbe, 'skillIds' | 'demonstrates' | 'result' | 'help'>[];
  guidance: string;
  changes?: SkillLevelChange[];
}
