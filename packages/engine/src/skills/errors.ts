import type { z } from 'zod';
import type { PlacementReviewStore } from '../store/placement-review-store.js';
import { gaugeSkills, type SkillProbe, skillMapText } from './gauge.js';
import { type SkillDiagnosticState, skillDiagnosticStateSchema } from './schema.js';

export class SkillDiagnosticError extends Error {}

const kebabCase =
  'skillIds, topicId, and courseId must be lowercase kebab-case, such as activation-functions.';
const helpRequired =
  'Each answer needs help set to none, hint, or explanation. Diagnostic answers use help none. A hint caps a rise at 3 and an explanation caps it at 2.';

export function skillFailure(message: string, state?: SkillDiagnosticState): SkillDiagnosticError {
  if (!state) return new SkillDiagnosticError(message);
  const ids = state.skills.map((skill) => skill.id).join(', ');
  const located = `${message} Use these sub-skill ids: ${ids}.`;
  if (state.complete) return new SkillDiagnosticError(located);
  const map = skillMapText(state.topic, gaugeSkills(state.skills, state.probes));
  return new SkillDiagnosticError(`${located} Partial skill map:\n${map}`);
}

export function assertDiagnosticProbes(
  topic: string,
  skills: SkillDiagnosticState['skills'],
  probes: SkillProbe[],
): void {
  const state: SkillDiagnosticState = { topic, skills, probes, complete: false };
  const ids = new Set(skills.map((skill) => skill.id));
  if (ids.size !== skills.length) {
    throw skillFailure(
      'Each sub-skill needs its own lowercase kebab-case id, such as activation-functions.',
      state,
    );
  }
  probes.forEach((probe, index) => {
    if (probe.phase !== 'diagnostic') {
      throw skillFailure(
        'Diagnostic answers cannot be recorded as practice or review. Keep help as none and send them with save_skill_diagnostic.',
        state,
      );
    }
    if (probe.help !== 'none') {
      throw skillFailure(
        'Do not give hints or explanations during the diagnostic. Set help to none.',
        state,
      );
    }
    if (probe.skillIds.some((id) => !ids.has(id))) {
      throw skillFailure('Each answer must name sub-skills from this diagnostic.', state);
    }
    if (index === 0 && probe.demonstrates > 2) {
      throw skillFailure(
        'Start the diagnostic with an easy question at demonstrates 1 or 2.',
        state,
      );
    }
    if (goesBackwardOnKnownSkills(probes, index, probe)) {
      throw skillFailure(
        'That easier question goes backward. Ask it only on a new sub-skill, or on the same sub-skill after a miss or unknown.',
        state,
      );
    }
  });
  if (probes.length > 5) {
    throw skillFailure('A diagnostic has at most 5 questions.', state);
  }
}

export async function explainSkillRejection(
  store: PlacementReviewStore,
  userId: string,
  error: z.ZodError,
  body: unknown,
): Promise<SkillDiagnosticError> {
  const message = skillIssueText(error);
  const id = diagnosticIdFrom(body);
  if (!id) return new SkillDiagnosticError(message);
  const [run] = await store.listDiagnosticRuns(userId, { id });
  if (run?.kind !== 'skill_map') return new SkillDiagnosticError(message);
  const state = skillDiagnosticStateSchema.safeParse(run.state);
  if (!state.success) return new SkillDiagnosticError(message);
  return skillFailure(message, state.data);
}

export function stampEvidenceProbe<T extends { on?: string; phase?: string }>(
  probe: T,
  today: string,
): T & { on: string; phase: string } {
  return { ...probe, phase: probe.phase ?? 'practice', on: probe.on ?? today };
}

function skillIssueText(error: z.ZodError): string {
  const notes = [
    ...new Set(error.issues.map((issue) => issueGuidance(issue))),
    kebabCase,
    helpRequired,
  ];
  return [...new Set(notes)].join(' ');
}

function issueGuidance(issue: z.ZodIssue): string {
  const parts = issue.path.map(String);
  if (parts.includes('help')) return helpRequired;
  if (
    parts.some(
      (part) => part === 'id' || part === 'skillIds' || part === 'topicId' || part === 'courseId',
    )
  ) {
    return kebabCase;
  }
  if (parts.includes('on')) return 'on must be a calendar day YYYY-MM-DD.';
  if (parts.includes('phase')) return 'phase must be practice or review.';
  if (parts.includes('spaced')) return 'spaced must be true or false.';
  if (parts.includes('demonstrates')) return 'demonstrates must be 1, 2, 3, 4, or 5.';
  if (parts.includes('result')) return 'result must be correct, incorrect, or unknown.';
  if (parts.includes('skills')) {
    return 'Send 4 to 10 sub-skills. Each needs a lowercase kebab-case id and a label.';
  }
  if (parts.includes('probes')) {
    return 'Send the diagnostic answers so far. Each needs skillIds, demonstrates, result, and help.';
  }
  if (parts.includes('topic')) return 'Send the topic name.';
  if (parts.includes('diagnosticId')) {
    return 'diagnosticId must be the id returned by save_skill_diagnostic.';
  }
  const keys = unrecognizedKeys(issue);
  if (keys.length > 0) {
    if (keys.some((key) => key === 'on' || key === 'spaced' || key === 'phase')) {
      return 'Record on, spaced, and phase with update_skill_evidence, not on a diagnostic answer.';
    }
    return `Remove unrecognized keys: ${keys.join(', ')}.`;
  }
  const path = parts.join('.');
  return path ? `${path}: ${issue.message}` : issue.message;
}

function unrecognizedKeys(issue: z.ZodIssue): string[] {
  if (issue.code !== 'unrecognized_keys' || !('keys' in issue) || !Array.isArray(issue.keys)) {
    return [];
  }
  return issue.keys.filter((key): key is string => typeof key === 'string');
}

function diagnosticIdFrom(body: unknown): string | undefined {
  if (!body || typeof body !== 'object' || !('diagnosticId' in body)) return;
  const id = body.diagnosticId;
  return typeof id === 'string' && id.trim() ? id.trim() : undefined;
}

function goesBackwardOnKnownSkills(
  probes: readonly SkillProbe[],
  index: number,
  probe: SkillProbe,
): boolean {
  if (probe.skillIds.length === 0) return false;
  return probe.skillIds.every((skillId) =>
    probes
      .slice(0, index)
      .some(
        (earlier) =>
          earlier.result === 'correct' &&
          earlier.demonstrates > probe.demonstrates &&
          earlier.skillIds.includes(skillId),
      ),
  );
}
