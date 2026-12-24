import { z } from 'zod';

const id = z.string().min(1);
const option = z.object({ id, text: z.string(), label: z.string().optional() });
export const exercise = z.object({
  type: id,
  prompt: id,
  code: z.string().optional(),
  options: z.array(option).optional(),
  multi: z.boolean().optional(),
  rubric: z.array(z.object({ id, criterion: id })).optional(),
  fix_options: z.array(option).optional(),
});
export type Exercise = z.infer<typeof exercise>;
export function answerFor(question: Exercise, selected: string[], input: string) {
  const value = input.trim();
  switch (question.type) {
    case 'mc':
      return question.multi ? selected : selected[0];
    case 'debug':
      return { line: Number(value), fixId: selected[0] };
    case 'explain':
      return { text: value, metCriteria: selected };
    case 'numeric':
      return Number.isFinite(Number(value)) ? Number(value) : value;
    default:
      return value;
  }
}

export function submission(
  target: Record<string, unknown>,
  question: Exercise,
  selected: string[],
  input: string,
) {
  return {
    name: 'submit_answer',
    arguments: { target, answer: answerFor(question, selected, input) },
  };
}
