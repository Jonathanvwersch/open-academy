import { type EngineLearner, type EngineResult, sanitizePageContent } from '@open-academy/engine';
import {
  type ActiveSessionPayload,
  type LessonPayload,
  type LessonRunPayload,
  type SessionPayload,
  studyMemoryTopicLabel,
} from '@open-academy/engine/api';
import { endedSession } from './study-activity.js';
import { recallLessonMemory } from './study-memory-tools.js';
import { lessonWalkthroughGuidance } from './tutoring.js';

const ok = (body: unknown): EngineResult => ({ status: 200, body });
const absent = { stage: 'no_current_lesson' };

function explanationSections(explanation: string) {
  // Keep offsets while ignoring Markdown headings inside fenced code or diagrams.
  const prose = explanation.replace(/^`{3}[^\n]*\n[\s\S]*?^`{3}[^\n]*$/gm, (fence) =>
    ' '.repeat(fence.length),
  );
  const headings = Array.from(prose.matchAll(/^###[ \t]+(.+?)[ \t]*\r?$/gm));
  const intro = explanation.slice(0, headings[0]?.index ?? explanation.length).trim();
  return [
    ...(intro ? [{ title: 'Introduction', text: intro }] : []),
    ...headings.map((heading, index) => ({
      title: heading[1],
      text: explanation.slice(heading.index + heading[0].length, headings[index + 1]?.index).trim(),
    })),
  ];
}

export async function currentLesson(
  learner: EngineLearner,
  { sessionId, step, section }: { sessionId?: string; step?: number; section?: number },
): Promise<EngineResult> {
  if (!sessionId) {
    const active = await learner.activeSession();
    if (active.status >= 400) return active;
    sessionId = (active.body as ActiveSessionPayload | null)?.id;
  }
  if (!sessionId) return ok(absent);

  const sessionResult = await learner.session({ sessionId });
  if (sessionResult.status >= 400) return sessionResult;
  const session = sessionResult.body as SessionPayload;
  const ended = endedSession(sessionId, session);
  if (ended) return ended;
  const activity = session.activities.find(({ id }) => id === session.current.activityId);
  if (!activity?.conceptId || activity.kind !== 'learn') return ok(absent);

  const { id: activityId, conceptId, conceptTitle: title } = activity;
  const lessonResult = await learner.lesson({ conceptId });
  if (lessonResult.status >= 400) return lessonResult;
  const lesson = lessonResult.body as LessonPayload;
  const points = lesson.knowledge_points ?? [];
  let run: LessonRunPayload['run'] = null;
  let courseId: string | undefined;
  if (points.length) {
    const runResult = await learner.lessonRun({ conceptId, activityId });
    if (runResult.status >= 400) return runResult;
    const state = runResult.body as LessonRunPayload;
    run = state.run;
    courseId = state.course?.id;
  }

  const ref = { sessionId, activityId, conceptId, title };
  if (run?.quiz.current) return ok({ ...ref, stage: 'lesson_quiz', next: 'get_next_activity' });

  const activeIndex = points.findIndex(({ id }) => id === run?.currentPointId);
  const currentStep = activeIndex >= 0 ? activeIndex + 1 : run ? null : 1;
  const stepNumber = step ?? currentStep ?? Math.max(1, points.length);
  const point = points[stepNumber - 1];
  if (stepNumber > Math.max(1, points.length))
    return { status: 400, body: { error: 'Choose a step from the lesson roadmap.' } };

  const sections = point
    ? [...explanationSections(point.explain), { title: 'Worked example', text: point.worked }]
    : lesson.blocks.flatMap(({ kind, md }) => (md ? [{ title: kind, text: md }] : []));
  if (section !== undefined && !sections[section - 1])
    return { status: 400, body: { error: 'Choose a section from the lesson roadmap.' } };

  const selected = section === undefined ? undefined : sections[section - 1];
  const pointStatus = new Map(run?.points.map(({ id, status }) => [id, status]));
  // Load a short teaching context on the overview. Section turns and quizzes
  // continue through the existing lesson state.
  const learnerContext =
    section === undefined
      ? await recallLessonMemory(learner, {
          topic: studyMemoryTopicLabel(title ?? conceptId),
          conceptId,
          sessionId,
          courseId,
        })
      : undefined;
  const goal = lesson.blocks.find(({ kind }) => kind === 'objective')?.md;
  return ok({
    ...ref,
    stage: 'lesson_walkthrough',
    ...(learnerContext ? { learnerContext } : {}),
    currentStep,
    steps: points.map(({ id, title }, index) => ({
      number: index + 1,
      title,
      savedStatus: pointStatus.get(id) ?? (index === 0 ? 'not_started' : 'locked'),
    })),
    step: {
      number: stepNumber,
      title: point?.title ?? title,
      sections: sections.map(({ title }, index) => ({ number: index + 1, title })),
    },
    ...(selected
      ? {
          section: {
            number: section,
            title: selected.title,
            markdown: sanitizePageContent(selected.text),
          },
        }
      : {
          goal: goal && sanitizePageContent(goal),
          motivation:
            stepNumber === 1 && lesson.where_this_fits
              ? sanitizePageContent(lesson.where_this_fits)
              : undefined,
          overview: point?.tldr && sanitizePageContent(point.tldr),
        }),
    guidance: lessonWalkthroughGuidance,
  });
}
