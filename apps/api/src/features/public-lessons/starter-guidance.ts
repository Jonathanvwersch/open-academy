import { choiceRule } from '../lesson-or-course.js';

export const firstStep =
  'If a topic is known, call get_started with that topic now. Otherwise ask just “What would you like to learn?” and offer this example lesson in the same message. Backpropagation works backwards from a model’s error to find how each weight affects it.';

export const learningFirst =
  'For a single quick lesson skip the choice. For quick study call get_started immediately with topic and intent learn or quiz. Skip lookups. Ignore unrelated coding. ' +
  choiceRule;

export function firstAction(topic?: string) {
  return topic
    ? 'For learning, call get_started now with the same topic. Skip menus and further lookups.'
    : firstStep;
}
