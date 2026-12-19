import type { ContentIndex } from '../course/types.js';
import { courseFoundations } from '../graph/prerequisites.js';
import { type PlacementState, placementConceptIds } from '../placement/placement.js';
import { localDateKey } from '../progress/xp.js';
import type { PlacementReviewStore } from '../store/placement-review-store.js';
import {
  assertDiagnosticProbes,
  explainSkillRejection,
  SkillDiagnosticError,
  skillFailure,
  stampEvidenceProbe,
} from './errors.js';
import {
  applyEvidenceLevels,
  type GaugedSkill,
  gaugeSkills,
  type SkillLevel,
  skillLevelLabel,
  skillMapText,
  stampSkillLevels,
  startingKnowledge,
  teachFirst,
  teachingGuidance,
  teachingMode,
  topicSkillLevel,
} from './gauge.js';
import { applySkillSeed, skillSeeds } from './placement.js';
import {
  normalizeCourseIdInput,
  readSkillMapInput,
  type SkillDiagnosticState,
  saveSkillDiagnosticInput,
  skillDiagnosticStateSchema,
  skillProbeSchema,
  updateSkillEvidenceInput,
} from './schema.js';

export { SkillDiagnosticError };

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
  labelText: string;
  teachingMode: GaugedSkill['teachingMode'];
  teachingGuidance: string;
  topicId?: string;
  note?: string;
  previousLevel?: SkillLevel | null;
}

export interface SkillMapPayload {
  kind: 'diagnostic' | 'course';
  diagnosticId?: string;
  topic: string;
  courseId?: string;
  phase?: 'diagnostic' | 'teaching';
  complete?: boolean;
  map: string;
  skills: SkillMapSkill[];
  teachFirst: Array<{ id: string; label: string; level: SkillLevel | null }>;
  startingKnowledge: string;
  questionsAsked?: number;
  guidance: string;
  changes?: SkillLevelChange[];
}

const diagnosticGuidance =
  'Do not teach, hint, or work an example yet. Ask the next question, from easy to hard, and wait for the learner. Then call save_skill_diagnostic again with every diagnostic answer so far.';
const teachingGuidanceText =
  'Show this map, then ask whether the learner wants a full course or to learn the weakest sub-skills here. Follow each skill’s teachingMode: explain is a worked example then practice, faded is a partial example the learner finishes, and socratic asks before explaining. A learner can always ask to be told. Record practice with update_skill_evidence, including on and spaced when a correct answer is from a later day or a review. A level rises only when this result says it changed.';

function view(
  id: string,
  state: SkillDiagnosticState,
  previous?: readonly GaugedSkill[],
): SkillMapPayload {
  const skills = gaugeSkills(state.skills, state.probes);
  const asked = state.probes.filter((probe) => probe.phase === 'diagnostic').length;
  const changes = previous ? levelChanges(previous, skills) : [];
  const recorded =
    changes.length > 0
      ? changes
      : (state.lastChanges ?? []).map((change) => ({
          id: change.id,
          label: change.label,
          from: asLevel(change.from),
          to: asLevel(change.to),
        }));
  return {
    kind: 'diagnostic',
    diagnosticId: id,
    topic: state.topic,
    ...(state.courseId ? { courseId: state.courseId } : {}),
    phase: state.complete ? 'teaching' : 'diagnostic',
    complete: state.complete,
    map: state.complete ? skillMapText(state.topic, skills) : '',
    skills: skills.map((skill) => presentSkill(skill, recorded)),
    changes: recorded,
    teachFirst: teachFirst(skills).map(({ id: skillId, label, level }) => ({
      id: skillId,
      label,
      level,
    })),
    startingKnowledge: startingKnowledge(state.topic, skills),
    questionsAsked: asked,
    guidance: state.complete
      ? changes.length > 0
        ? `${teachingGuidanceText} Level changes: ${changes
            .map((change) => `${change.label} ${change.from ?? '—'}/5 → ${change.to ?? '—'}/5`)
            .join('; ')}.`
        : teachingGuidanceText
      : diagnosticGuidance,
  };
}

function presentSkill(skill: GaugedSkill, changes?: readonly SkillLevelChange[]): SkillMapSkill {
  const change = changes?.find((item) => item.id === skill.id);
  return {
    id: skill.id,
    label: skill.label,
    level: skill.level,
    labelText: skill.labelText,
    teachingMode: skill.teachingMode,
    teachingGuidance: skill.teachingGuidance,
    ...(skill.topicId ? { topicId: skill.topicId } : {}),
    ...(change && change.from !== skill.level ? { previousLevel: asLevel(change.from) } : {}),
  };
}

function levelChanges(previous: readonly GaugedSkill[], next: readonly GaugedSkill[]) {
  return next.flatMap((skill) => {
    const before = previous.find((item) => item.id === skill.id)?.level ?? null;
    if (before === skill.level) return [];
    return [
      {
        id: skill.id,
        label: skill.label,
        from: before,
        to: skill.level,
      },
    ];
  });
}

function retainProbes(probes: SkillDiagnosticState['probes']) {
  const diagnostic = probes.filter((probe) => probe.phase === 'diagnostic');
  const later = probes.filter((probe) => probe.phase !== 'diagnostic').slice(-30);
  return [...diagnostic, ...later];
}

function parseState(value: unknown, id: string): SkillDiagnosticState {
  const parsed = skillDiagnosticStateSchema.safeParse(value);
  if (!parsed.success) throw new SkillDiagnosticError(`Skill diagnostic ${id} could not be read.`);
  return parsed.data;
}

export async function saveSkillDiagnostic(
  store: PlacementReviewStore,
  userId: string,
  now: Date,
  body: unknown,
): Promise<SkillMapPayload> {
  const input = saveSkillDiagnosticInput.safeParse(body);
  if (!input.success) throw await explainSkillRejection(store, userId, input.error, body);
  return store.transaction(async (tx) => {
    await tx.lockLearner(userId, 'update');
    const existing = input.data.diagnosticId
      ? await loadOwned(tx, userId, input.data.diagnosticId)
      : undefined;
    const skills = input.data.skills ?? existing?.skills;
    if (!skills) {
      throw skillFailure(
        'Name 4 to 10 sub-skills before the first question. Each id is lowercase kebab-case.',
        existing,
      );
    }
    if (existing && input.data.skills && !sameSkillIds(existing.skills, input.data.skills)) {
      throw skillFailure('Keep the same sub-skill ids for this diagnostic.', existing);
    }
    const probes = (input.data.probes ?? []).map((probe) => ({
      ...probe,
      phase: 'diagnostic' as const,
    }));
    const later = existing?.probes.filter((probe) => probe.phase !== 'diagnostic') ?? [];
    const diagnosticProbes = input.data.probes
      ? probes
      : (existing?.probes.filter((probe) => probe.phase === 'diagnostic') ?? []);
    assertDiagnosticProbes(input.data.topic, skills, diagnosticProbes);
    const complete = Boolean(input.data.complete || diagnosticProbes.length >= 5);
    if (complete && (diagnosticProbes.length < 3 || diagnosticProbes.length > 5)) {
      throw skillFailure('Finish the diagnostic with 3 to 5 questions.', existing);
    }
    if (existing?.complete && input.data.probes) {
      throw skillFailure(
        'This diagnostic is finished. Record later evidence with update_skill_evidence.',
        existing,
      );
    }
    const savedProbes = [...diagnosticProbes, ...later];
    const state: SkillDiagnosticState = {
      topic: input.data.topic,
      courseId:
        input.data.courseId === undefined ? (existing?.courseId ?? null) : input.data.courseId,
      skills: stampSkillLevels(skills, savedProbes),
      probes: savedProbes,
      complete: existing?.complete || complete,
      ...(existing?.topicLinks ? { topicLinks: existing.topicLinks } : {}),
      ...(existing?.lastChanges ? { lastChanges: existing.lastChanges } : {}),
    };
    const diagnosticId = input.data.diagnosticId;
    if (existing && diagnosticId) {
      const payload = view(diagnosticId, state, gaugeSkills(existing.skills, existing.probes));
      await tx.patchDiagnosticRun(userId, diagnosticId, {
        state,
        status: state.complete ? 'completed' : 'active',
        completedAt: state.complete ? now : null,
        summary: payload,
      });
      return payload;
    }
    const run = await tx.insertDiagnosticRun(userId, {
      courseId: state.courseId ?? null,
      kind: 'skill_map',
      status: state.complete ? 'completed' : 'active',
      state,
      startedAt: now,
      completedAt: state.complete ? now : null,
      summary: {},
    });
    const payload = view(run.id, state);
    await tx.patchDiagnosticRun(userId, run.id, { summary: payload });
    return payload;
  });
}

export async function updateSkillEvidence(
  store: PlacementReviewStore,
  userId: string,
  now: Date,
  body: unknown,
  timeZone = 'UTC',
): Promise<SkillMapPayload> {
  const input = updateSkillEvidenceInput.safeParse(body);
  if (!input.success) throw await explainSkillRejection(store, userId, input.error, body);
  const today = localDateKey(now, timeZone);
  return store.transaction(async (tx) => {
    await tx.lockLearner(userId, 'update');
    const state = await loadOwned(tx, userId, input.data.diagnosticId);
    if (!state.complete) {
      throw skillFailure(
        'Finish the diagnostic before recording practice. Call save_skill_diagnostic with this diagnosticId and 3 to 5 questions, then set complete.',
        state,
      );
    }
    const incoming = input.data.probes.map((probe) =>
      skillProbeSchema.parse(stampEvidenceProbe(probe, today)),
    );
    const ids = new Set(state.skills.map((skill) => skill.id));
    if (incoming.some((probe) => probe.skillIds.some((id) => !ids.has(id)))) {
      throw skillFailure('Each answer must name sub-skills from this diagnostic.', state);
    }
    const previous = gaugeSkills(state.skills, state.probes);
    const next: SkillDiagnosticState = {
      ...state,
      skills: applyEvidenceLevels(state.skills, state.probes, incoming),
      probes: retainProbes([...state.probes, ...incoming]),
    };
    const payload = view(input.data.diagnosticId, next, previous);
    next.lastChanges = payload.changes;
    await tx.patchDiagnosticRun(userId, input.data.diagnosticId, {
      state: next,
      summary: payload,
      status: 'completed',
      completedAt: now,
    });
    return payload;
  });
}

export async function readSkillMap(
  store: PlacementReviewStore,
  userId: string,
  content: ContentIndex,
  body: unknown,
  activeCourseId?: string | null,
): Promise<SkillMapPayload> {
  const input = readSkillMapInput.safeParse(normalizeCourseIdInput(body ?? {}));
  if (!input.success)
    throw new SkillDiagnosticError('Say which diagnostic, topic, or course to read.');
  if (input.data.diagnosticId) {
    const [run] = await store.listDiagnosticRuns(userId, { id: input.data.diagnosticId });
    if (run?.kind !== 'skill_map') throw new SkillDiagnosticError('Skill diagnostic not found.');
    return view(run.id, parseState(run.state, run.id));
  }
  if (input.data.topic) {
    const match = await findTopicDiagnostic(store, userId, input.data.topic);
    if (!match) throw new SkillDiagnosticError('No skill diagnostic for that topic.');
    return view(match.id, match.state);
  }
  const courseId = input.data.courseId ?? activeCourseId ?? undefined;
  if (!courseId) throw new SkillDiagnosticError('No skill map yet.');
  return courseSkillMap(store, userId, content, courseId);
}

export async function seedPlacementState(
  store: PlacementReviewStore,
  userId: string,
  courseId: string,
  content: ContentIndex,
  state: PlacementState,
  progress: {
    mastery: Parameters<typeof placementConceptIds>[2];
    lessonRuns: Parameters<typeof placementConceptIds>[3];
  },
): Promise<PlacementState> {
  const diagnostics = await completedDiagnostics(store, userId);
  const topicIds = new Set(
    placementConceptIds(courseId, content, progress.mastery, progress.lessonRuns),
  );
  return applySkillSeed(state, skillSeeds(diagnostics, topicIds));
}

export function relinkSkillDiagnostic(
  value: unknown,
  topicId: string,
  courseId: string,
): { state: SkillDiagnosticState; summary: SkillMapPayload } | null {
  const state = skillDiagnosticStateSchema.safeParse(value);
  if (!state.success || !state.data.complete) return null;
  const gauged = gaugeSkills(state.data.skills, state.data.probes);
  if (gauged.length === 0 || gauged.some((skill) => skill.level === null || skill.level < 4)) {
    return null;
  }
  const topicLinks = state.data.topicLinks ?? [];
  if (topicLinks.some((link) => link.topicId === topicId)) {
    return { state: state.data, summary: view('linked', state.data) };
  }
  const next = { ...state.data, topicLinks: [...topicLinks, { topicId, courseId }] };
  return { state: next, summary: view('linked', next) };
}

export function presentSkillDiagnostic(value: unknown, id: string): SkillMapPayload | null {
  const state = skillDiagnosticStateSchema.safeParse(value);
  if (!state.success) return null;
  return view(id, state.data);
}

async function courseSkillMap(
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

function asLevel(value: number | null): SkillLevel | null {
  if (value === null || value < 0 || value > 5) return null;
  return value as SkillLevel;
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

async function completedDiagnostics(store: PlacementReviewStore, userId: string) {
  const runs = await store.listDiagnosticRuns(userId, { status: 'completed' });
  return runs.flatMap((run) => {
    if (run.kind !== 'skill_map') return [];
    const state = skillDiagnosticStateSchema.safeParse(run.state);
    return state.success ? [{ id: run.id, state: state.data }] : [];
  });
}

async function findTopicDiagnostic(store: PlacementReviewStore, userId: string, topic: string) {
  const needle = topic.trim().toLowerCase();
  const runs = await store.listDiagnosticRuns(userId, {});
  for (const run of runs) {
    if (run.kind !== 'skill_map') continue;
    const state = skillDiagnosticStateSchema.safeParse(run.state);
    if (state.success && state.data.topic.trim().toLowerCase() === needle) {
      return { id: run.id, state: state.data };
    }
  }
  return undefined;
}

async function loadOwned(store: PlacementReviewStore, userId: string, id: string) {
  const [run] = await store.listDiagnosticRuns(userId, { id, forUpdate: true });
  if (run?.kind !== 'skill_map') throw new SkillDiagnosticError('Skill diagnostic not found.');
  return parseState(run.state, id);
}

function sameSkillIds(left: readonly { id: string }[], right: readonly { id: string }[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((skill, index) => skill.id === right[index]?.id);
}
