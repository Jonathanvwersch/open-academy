import { localDateKey, shiftLocalDate } from '../progress/xp.js';
import type { DiagnosticRun, PlacementReviewStore } from '../store/placement-review-store.js';
import { type SkillDiagnosticState, skillDiagnosticStateSchema } from './schema.js';

type Probes = SkillDiagnosticState['probes'];

export function skillActivityRuns(runs: DiagnosticRun[]) {
  return runs.flatMap((run) => {
    if (run.kind !== 'skill_map' || run.status === 'abandoned') return [];
    const parsed = skillDiagnosticStateSchema.safeParse(run.state);
    return parsed.success ? [{ id: run.id, startedAt: run.startedAt, state: parsed.data }] : [];
  });
}

// Keep only daily participation outside the bounded mastery evidence window.
export function retainEvidence(state: SkillDiagnosticState, probes: Probes) {
  const diagnostic = probes.filter((p) => p.phase === 'diagnostic');
  const later = probes.filter((p) => p.phase !== 'diagnostic');
  const archive = dailyActivity(state.archive, later.slice(0, -30));
  return {
    probes: [...diagnostic, ...later.slice(-30)],
    ...(archive.length ? { archive } : {}),
  };
}

function validDate(date: string) {
  return Number.isFinite(Date.parse(date)) && shiftLocalDate(date, 0) === date;
}

function dailyActivity(archive: SkillDiagnosticState['archive'] = [], probes: Probes) {
  const days = new Map(archive.map((day) => [day.on, { ...day }]));
  for (const probe of probes) {
    if (!probe.on || !validDate(probe.on) || probe.phase === 'diagnostic') continue;
    const day = days.get(probe.on) ?? { on: probe.on, practice: [], review: [] };
    const kind = probe.spaced || probe.phase === 'review' ? 'review' : 'practice';
    day[kind] = [...new Set([...day[kind], ...probe.skillIds])];
    days.set(day.on, day);
  }
  return [...days.values()].sort((a, b) => a.on.localeCompare(b.on));
}

type SkillRuns = ReturnType<typeof skillActivityRuns>;

export function skillStudyDays(runs: SkillRuns, timeZone: string) {
  const dates = new Set<string>();
  for (const { startedAt, state } of runs) {
    for (const day of state.archive ?? []) dates.add(day.on);
    for (const probe of state.probes) {
      // Diagnostic answers were originally saved without dates.
      const date =
        probe.on ?? (probe.phase === 'diagnostic' ? localDateKey(startedAt, timeZone) : undefined);
      if (date && validDate(date)) dates.add(date);
    }
  }
  return dates;
}

export function skillReviews(runs: SkillRuns, today: string) {
  const queue = [];
  let completed = 0;
  let practiced = 0;
  for (const { id, state } of runs) {
    const days = dailyActivity(state.archive, state.probes).filter(({ on }) => on <= today);
    for (const skill of state.skills) {
      let dueOn: string | undefined;
      for (const day of days) {
        const practice = day.practice.includes(skill.id);
        const review = day.review.includes(skill.id);
        if (!practice && !review) continue;
        practiced++;
        // One check per skill and local day. A later answer satisfies the pending check.
        if (review || dueOn) completed++;
        dueOn = review ? undefined : shiftLocalDate(day.on, 1);
      }
      if (state.reviewQueue)
        dueOn = state.reviewQueue.find((item) => item.skillId === skill.id)?.dueOn;
      if (dueOn) {
        queue.push({
          diagnosticId: id,
          skillId: skill.id,
          label: skill.label,
          dueOn,
          due: dueOn <= today,
        });
      }
    }
  }
  queue.sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  return { practiced, completed, dueNow: queue.filter((s) => s.due).length, queue };
}

// Materialize just the due dates alongside the evidence so reconnects never load probe history.
export async function scheduleSkillReviews(
  store: PlacementReviewStore,
  userId: string,
  state: SkillDiagnosticState,
  today: string,
  incoming: Probes,
  previous?: SkillDiagnosticState,
) {
  function dates(source: SkillDiagnosticState) {
    return skillReviews([{ id: '', startedAt: new Date(today), state: source }], today).queue.map(
      ({ skillId, dueOn }) => ({ skillId, dueOn }),
    );
  }
  const pending = previous?.reviewQueue ?? (previous ? dates(previous) : []);
  state.reviewQueue = pending;
  if (!incoming.length || (await store.getSettings(userId))?.prefs.reviewsEnabled === false) return;
  const touched = new Set(incoming.flatMap((probe) => probe.skillIds));
  const updated = dates({ ...state, reviewQueue: undefined }).filter((item) =>
    touched.has(item.skillId),
  );
  const last = incoming.at(-1);
  if (!updated.length && last?.on)
    updated.push({ skillId: last.skillIds[0], dueOn: shiftLocalDate(last.on, 1) });
  state.reviewQueue = [...pending.filter((item) => !touched.has(item.skillId)), ...updated];
}
