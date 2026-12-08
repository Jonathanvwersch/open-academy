export type Draft = {
  id: string;
  title: string;
  kind: 'course' | 'lesson';
  revision: number;
  createdAt?: string | null;
  dueAt: string | null;
  objective?: string | null;
  publishedVersion?: number | null;
  series?: { id: string; title: string; position: number } | null;
};

type SeriesEntry = { draft: Draft; title: string; position: number };
type LessonSeries = { id: string; title: string; lessons: SeriesEntry[] };

export function organizeSavedLessons(drafts: Draft[]) {
  const series = new Map<string, LessonSeries>();
  const individual: Draft[] = [];
  for (const draft of drafts) {
    if (draft.kind !== 'lesson') continue;
    if (draft.series) {
      add(
        `series-${draft.series.id}`,
        draft.series.title,
        draft,
        draft.title,
        draft.series.position,
      );
      continue;
    }
    // Older saves only have titles, such as "Motors 1: Back-EMF and PWM".
    const numbered = /^(.+?)\s+([1-9][0-9]{0,3}):\s*(\S.*)$/.exec(draft.title);
    const assessment = /^(.+?)\s+(Final Assessment)$/i.exec(draft.title);
    const seriesTitle = numbered?.[1] ?? assessment?.[1];
    if (seriesTitle) {
      add(
        `legacy-series-${seriesTitle.toLowerCase()}`,
        seriesTitle,
        draft,
        numbered?.[3] ?? 'Final assessment',
        numbered ? Number(numbered[2]) : Infinity,
      );
    } else {
      individual.push(draft);
    }
  }

  const groups: LessonSeries[] = [];
  for (const group of series.values()) {
    const positions = new Set(group.lessons.map(({ position }) => position));
    if (
      group.id.startsWith('legacy-') &&
      (positions.size < 2 || positions.size !== group.lessons.length)
    ) {
      individual.push(...group.lessons.map(({ draft }) => draft));
      continue;
    }
    group.lessons.sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
    groups.push(group);
  }

  return {
    groups: groups.sort((a, b) => a.title.localeCompare(b.title)),
    individual: individual.sort((a, b) => a.title.localeCompare(b.title)),
  };

  function add(id: string, title: string, draft: Draft, lessonTitle: string, position: number) {
    const group = series.get(id) ?? { id, title, lessons: [] };
    group.lessons.push({ draft, title: lessonTitle, position });
    series.set(id, group);
  }
}
