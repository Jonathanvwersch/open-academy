import type { ContentIndex } from '../course/types.js';
import { type PlacementState, placementConceptIds } from '../placement/placement.js';
import { localDateKey } from '../progress/xp.js';
import type { PlacementReviewStore } from '../store/placement-review-store.js';
import { retainEvidence, scheduleSkillReviews } from './activity.js';
import { asLevel, completedDiagnostics, courseSkillMap } from './course-map.js';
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
  skillMapText,
  stampSkillLevels,
  startingKnowledge,
  teachFirst,
} from './gauge.js';
import type { SkillLevelChange, SkillMapPayload, SkillMapSkill } from './payload.js';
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

export type { SkillLevelChange, SkillMapPayload, SkillMapSkill } from './payload.js';
export { SkillDiagnosticError };

const diagnosticGuidance =
  'Ask one unaided question at a time, starting easy. Append the answer to probes and call save_skill_diagnostic with the same diagnosticId and topic. Normally set complete after 3 to 5 questions. If the learner has only unknown or incorrect answers, stop probing and teach immediately.';
const teachingGuidanceText =
  'Show this map, then ask whether the learner wants a full course or to learn the weakest sub-skills here. Follow each skill’s teachingMode. Explain is a worked example then practice, faded is a partial example the learner finishes, and socratic asks before explaining. A learner can always ask to be told. Record practice with update_skill_evidence, including on and spaced when a correct answer is from a later day or a review. A level rises only when this result says it changed.';
const bankedPracticeGuidance =
  'Same-day practice is saved and waiting on a later-day or spaced review check to raise the level. Let the learner know their progress is banked, then move straight to the top teachFirst skill. Record practice with update_skill_evidence. A level rises only when this result says it changed.';

function readyForTeaching(probes: SkillDiagnosticState['probes']) {
  if (!probes.length) return false;
  if (probes.every((probe) => probe.result !== 'correct')) return true;
  return (
    probes.length >= 3 &&
    probes.slice(-2).every((probe) => probe.result !== 'correct') &&
    !probes.some((probe) => probe.result === 'correct' && probe.demonstrates > 2)
  );
}

function view(
  id: string,
  state: SkillDiagnosticState,
  previous?: readonly GaugedSkill[],
): SkillMapPayload {
  const skills = gaugeSkills(state.skills, state.probes);
  const diagnostic = state.probes.filter((probe) => probe.phase === 'diagnostic');
  const latest = state.probes.at(-1);
  const ordered = teachFirst(skills);
  const focus =
    latest && latest.result !== 'correct' && (state.complete || readyForTeaching(diagnostic))
      ? ordered.find(
          (skill) => latest.skillIds.includes(skill.id) && skill.teachingMode !== 'socratic',
        )
      : undefined;
  const priority = focus ? [focus, ...ordered.filter((skill) => skill !== focus)] : ordered;
  const changes = previous ? levelChanges(previous, skills) : [];
  const recorded = previous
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
    ...(focus && { teachNowSkillId: focus.id }),
    teachFirst: priority.map(({ id: skillId, label, level }) => ({
      id: skillId,
      label,
      level,
    })),
    startingKnowledge: startingKnowledge(state.topic, skills),
    questionsAsked: diagnostic.length,
    ...(!state.complete && {
      probes: diagnostic.map(({ skillIds, demonstrates, result, help }) => ({
        skillIds,
        demonstrates,
        result,
        help,
      })),
    }),
    guidance: nextGuidance(state.complete, focus, changes, skills),
  };
}

function nextGuidance(
  complete: boolean,
  focus: GaugedSkill | undefined,
  changes: SkillLevelChange[],
  skills: GaugedSkill[],
) {
  if (focus) {
    const example =
      focus.teachingMode === 'faded'
        ? 'Show a partially worked example and explain the missing step.'
        : 'Explain the missed step in plain language and show a worked example.';
    const followUp = complete
      ? 'Show the map and any reported level changes. Save later practice with update_skill_evidence.'
      : 'Call save_skill_diagnostic with this diagnosticId, topic and complete set to true to finish without another probe.';
    return `Stop quizzing and teach the top teachFirst skill now. ${example} Wait until after the example to ask another question. ${followUp}`;
  }
  if (!complete) return diagnosticGuidance;
  if (changes.length) {
    const scores = changes.map(
      (change) =>
        `${change.label} went from ${change.from ?? 'unchecked'} to ${change.to ?? 'unchecked'}`,
    );
    return `${teachingGuidanceText} Level changes. ${scores.join('. ')}.`;
  }
  return skills.some((skill) => skill.pendingLevel !== undefined)
    ? bankedPracticeGuidance
    : teachingGuidanceText;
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
    ...(skill.pendingLevel === undefined ? {} : { pendingLevel: skill.pendingLevel }),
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
  timeZone = 'UTC',
): Promise<SkillMapPayload> {
  const input = saveSkillDiagnosticInput.safeParse(body);
  if (!input.success) throw await explainSkillRejection(store, userId, input.error, body);
  return store.transaction(async (tx) => {
    await tx.lockLearner(userId, 'update');
    const today = localDateKey(now, timeZone);
    const starter = input.data.starterAnswer;
    if (
      starter &&
      (input.data.diagnosticId || input.data.probes || input.data.complete !== undefined)
    )
      throw skillFailure('Omit diagnosticId, probes and complete for a starter answer.');
    const first =
      starter &&
      skillProbeSchema.parse({
        phase: 'practice',
        skillIds: [starter.skillId],
        demonstrates: 1,
        help: starter.help,
        result: starter.result,
        on: today,
      });
    if (first) {
      const match = await findTopicDiagnostic(tx, userId, input.data.topic);
      if (match) {
        const state = await loadOwned(tx, userId, match.id);
        return recordPractice(tx, userId, now, match.id, state, [first], today);
      }
    }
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
    const previous = existing?.probes.filter((probe) => probe.phase === 'diagnostic') ?? [];
    const probes = (input.data.probes ?? []).map((probe, index) => ({
      ...probe,
      // Leave undated legacy answers tied to the original start of the diagnostic.
      on: probe.on ?? (previous[index] ? previous[index].on : today),
      phase: 'diagnostic' as const,
    }));
    const later = existing?.probes.filter((probe) => probe.phase !== 'diagnostic') ?? [];
    const diagnosticProbes = input.data.probes ? probes : previous;
    assertDiagnosticProbes(input.data.topic, skills, diagnosticProbes);
    if (starter && !skills.some((skill) => skill.id === starter.skillId))
      throw skillFailure('Use a skill ID from the starter map.');
    const beginner = readyForTeaching(diagnosticProbes);
    const complete = Boolean(beginner || input.data.complete || diagnosticProbes.length >= 5);
    if (complete && !beginner && diagnosticProbes.length < 3) {
      throw skillFailure(
        'Finish with 3 to 5 questions unless all answers are unknown or incorrect.',
        existing,
      );
    }
    if (existing?.complete && input.data.probes) {
      throw skillFailure(
        'This diagnostic is finished. Record later evidence with update_skill_evidence.',
        existing,
      );
    }
    // A resumed chat may have read an older list before acquiring the learner lock.
    for (const [index, saved] of previous.entries()) {
      const proposed = diagnosticProbes[index];
      if (
        !proposed ||
        proposed.result !== saved.result ||
        proposed.demonstrates !== saved.demonstrates ||
        proposed.help !== saved.help ||
        proposed.on !== saved.on ||
        (proposed.spaced !== undefined && proposed.spaced !== saved.spaced) ||
        proposed.skillIds.length !== saved.skillIds.length ||
        proposed.skillIds.some((id, i) => id !== saved.skillIds[i])
      ) {
        throw new SkillDiagnosticError(
          'Saved answers differ. Reload this diagnostic with read_skill_map before adding another answer.',
        );
      }
    }
    const savedProbes = [...previous, ...diagnosticProbes.slice(previous.length), ...later];
    // A taught example is practice evidence. It must never count as unaided placement.
    if (first) savedProbes.push(first);
    const state: SkillDiagnosticState = {
      topic: input.data.topic,
      courseId:
        input.data.courseId === undefined ? (existing?.courseId ?? null) : input.data.courseId,
      skills: stampSkillLevels(skills, savedProbes),
      probes: savedProbes,
      ...(existing?.archive ? { archive: existing.archive } : {}),
      complete: Boolean(starter) || existing?.complete || complete,
      ...(existing?.topicLinks ? { topicLinks: existing.topicLinks } : {}),
      ...(existing?.lastChanges ? { lastChanges: existing.lastChanges } : {}),
    };
    const added = first ? [first] : diagnosticProbes.slice(previous.length);
    await scheduleSkillReviews(tx, userId, state, today, added, existing);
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
    // A client retry before receiving its diagnostic ID must not create another review.
    if (diagnosticProbes.length) {
      const match = await findTopicDiagnostic(tx, userId, state.topic);
      if (
        match &&
        match.state.courseId === state.courseId &&
        match.state.complete === state.complete &&
        sameSkillIds(match.state.skills, state.skills) &&
        JSON.stringify(match.state.probes) ===
          JSON.stringify(state.probes.map((probe) => skillProbeSchema.parse(probe)))
      )
        return view(match.id, match.state);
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
        'Finish the diagnostic before recording practice. Call save_skill_diagnostic with this diagnosticId, topic and answers so far. Stop probing when the tool returns a completed map.',
        state,
      );
    }
    const incoming = input.data.probes.map((probe) =>
      skillProbeSchema.parse(stampEvidenceProbe(probe, today)),
    );
    return recordPractice(tx, userId, now, input.data.diagnosticId, state, incoming, today);
  });
}

async function recordPractice(
  tx: PlacementReviewStore,
  userId: string,
  now: Date,
  id: string,
  state: SkillDiagnosticState,
  incoming: SkillDiagnosticState['probes'],
  today: string,
) {
  const ids = new Set(state.skills.map((skill) => skill.id));
  if (incoming.some((probe) => probe.skillIds.some((id) => !ids.has(id)))) {
    throw skillFailure('Each answer must name sub-skills from this diagnostic.', state);
  }
  const previous = gaugeSkills(state.skills, state.probes);
  const next: SkillDiagnosticState = {
    ...state,
    skills: applyEvidenceLevels(state.skills, state.probes, incoming),
    ...retainEvidence(state, [...state.probes, ...incoming]),
  };
  await scheduleSkillReviews(tx, userId, next, today, incoming, state);
  const payload = view(id, next, previous);
  next.lastChanges = payload.changes;
  await tx.patchDiagnosticRun(userId, id, {
    state: next,
    summary: payload,
    status: state.complete ? 'completed' : 'active',
    completedAt: state.complete ? now : null,
  });
  return payload;
}

export async function readSkillMap(
  store: PlacementReviewStore,
  userId: string,
  content: ContentIndex,
  body: unknown,
  activeCourseId?: string | null,
  emptyOnMissing = false,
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
    if (!match && emptyOnMissing) return emptySkillMap(input.data.topic);
    if (!match) throw new SkillDiagnosticError('No skill diagnostic for that topic.');
    return view(match.id, match.state);
  }
  const courseId = input.data.courseId ?? activeCourseId ?? undefined;
  if (courseId && emptyOnMissing) {
    const course = content.coursesById.get(courseId);
    const map = course && (await courseSkillMap(store, userId, content, courseId));
    return map?.skills.length ? map : { ...emptySkillMap(course?.title ?? courseId), courseId };
  }
  if (courseId) return courseSkillMap(store, userId, content, courseId);
  const latest = await latestSkillDiagnostic(store, userId);
  return latest ? view(latest.id, latest.state) : emptySkillMap();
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

async function findTopicDiagnostic(store: PlacementReviewStore, userId: string, topic: string) {
  const needle = topic.trim().toLowerCase();
  for (const diagnostic of await skillDiagnostics(store, userId)) {
    if (diagnostic.state.topic.trim().toLowerCase() === needle) return diagnostic;
  }
  return undefined;
}

async function latestSkillDiagnostic(store: PlacementReviewStore, userId: string) {
  return (await skillDiagnostics(store, userId))[0];
}

async function skillDiagnostics(store: PlacementReviewStore, userId: string) {
  const runs = await store.listDiagnosticRuns(userId, {});
  return runs.flatMap((run) => {
    if (run.kind !== 'skill_map') return [];
    const state = skillDiagnosticStateSchema.safeParse(run.state);
    return state.success ? [{ id: run.id, state: state.data }] : [];
  });
}

function emptySkillMap(topic = 'No skill map yet'): SkillMapPayload {
  return {
    kind: 'empty',
    topic,
    map: '',
    skills: [],
    teachFirst: [],
    startingKnowledge: 'No skill map is saved yet.',
    guidance:
      'No skill map is saved yet. Ask what the learner wants to study, then start a skill diagnostic or pick a course.',
  };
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
