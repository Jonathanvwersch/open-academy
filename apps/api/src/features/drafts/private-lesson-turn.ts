import type { z } from 'zod';
import { privateLessonChoices } from './private-lesson-choice.js';
import type { privateLesson } from './schemas.js';
export function privateLessonTurn(
  lesson: z.infer<typeof privateLesson>,
  id: string,
  revision: number,
  attempt: number,
) {
  const index = (attempt - 1) % lesson.questions.length;
  const present = (offset: number) => {
    const { prompt, options } = lesson.questions[index + offset];
    const choices = privateLessonChoices(options);
    return {
      title: lesson.title,
      question: { prompt, options: choices.map((choice) => choice.text), choices },
      target: { id, revision, attempt: attempt + offset },
    };
  };
  return {
    attempt,
    ...present(0),
    upNext:
      index + 1 < lesson.questions.length ? { ...present(1), canPresentWhileSaving: true } : null,
    next: 'answer_private_lesson',
  };
}
