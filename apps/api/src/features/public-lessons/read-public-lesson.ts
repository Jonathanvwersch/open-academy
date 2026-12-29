import { type IndexedLesson, sanitizePageContent } from '@open-academy/engine';
import { z } from 'zod';

export type PublicLessonPage = {
  markdown: string;
  step: number | null;
  totalSteps: number;
  nextStep: number | null;
};

export function readPublicLesson(
  title: string,
  lesson: IndexedLesson,
  step?: number,
): PublicLessonPage | { error: string } {
  const sections = lessonSections(lesson);
  if (step !== undefined && !sections[step - 1]) {
    return { error: `This lesson has ${sections.length} steps.` };
  }
  const showAll = step === undefined;
  const parts = [`# ${title}`];
  if ((showAll || step === 1) && lesson.knowledge_points) {
    const objective = lesson.blocks.find((block) => block.kind === 'objective')?.md;
    for (const part of [
      objective,
      lesson.where_this_fits,
      ...(lesson.recap?.map((item) => item.text) ?? []),
    ]) {
      if (part) parts.push(sanitizePageContent(part));
    }
  }
  sections.forEach((section, index) => {
    if (showAll || step === index + 1) {
      parts.push(`## ${index + 1}. ${section.title}\n\n${sanitizePageContent(section.body)}`);
    }
  });
  if ((showAll || step === sections.length) && lesson.knowledge_points && lesson.summary) {
    parts.push(sanitizePageContent(lesson.summary));
  }
  return {
    markdown: parts.join('\n\n'),
    step: step ?? null,
    totalSteps: sections.length,
    nextStep: step !== undefined && step < sections.length ? step + 1 : null,
  };
}

function lessonSections(lesson: IndexedLesson) {
  return (
    lesson.knowledge_points?.map((point) => ({
      title: point.title,
      body: [point.tldr, point.explain, point.worked].filter(Boolean).join('\n\n'),
    })) ??
    lesson.blocks.flatMap((block) =>
      'exercise' in block ? [] : [{ title: block.kind, body: block.md }],
    )
  );
}

const id = z.string().min(1).max(160);
export const lessonOutput = z.object({
  lessonId: id,
  courseId: id.nullable(),
  kind: z.literal('private').optional(),
  draftId: z.uuid().optional(),
  revision: z.int().positive().optional(),
  title: z.string(),
  markdown: z.string(),
  step: z.int().positive().nullable(),
  totalSteps: z.int().nonnegative(),
  nextStep: z.int().positive().nullable(),
  nextLessonId: id.optional(),
});
