export const firstStep =
  'If a topic is known, call get_started with that topic now. Otherwise ask just “What would you like to learn?” and offer this example lesson in the same message. Backpropagation works backwards from a model’s error to find how each weight affects it.';

export const learningFirst =
  'For learning, call get_started immediately with the topic and intent learn or quiz, even without an Open Academy mention. Teach now. Skip discovery, memory, maps, drafts and diagnostics. Never ask again for a known topic. Ignore unrelated coding. Browse or author directly on request.';

export function firstAction(topic?: string) {
  return topic
    ? 'For learning, call get_started now with the same topic. Skip menus and further lookups.'
    : firstStep;
}
