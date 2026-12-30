import {
  type ContentIndex,
  type EngineLearner,
  firstLessonQuestion,
  sanitizePageContent,
} from '@open-academy/engine';
import { type CatalogDeck, topicKey } from '../../content/decks.js';
import { choiceGuidance } from '../lesson-or-course.js';
import { publicCourseRows } from './lesson-search.js';
import { firstStep } from './starter-guidance.js';
import { labeledChoices } from './study-tool-registry.js';
import type { TopicSearch } from './topic-search.js';

export type StarterAccess = {
  search: TopicSearch;
  learner?: () => EngineLearner;
  canPreview: (deckId: string, cardId: string) => Promise<boolean>;
  load: () => Promise<ContentIndex>;
  decks: () => CatalogDeck[];
  userId?: string | null;
  connected: boolean;
};

const unsaved = 'Give feedback in chat. Tell the learner this answer is not saved.';
const save =
  'After the learner answers, call submit_answer with the exact target and their answer. Use option IDs for choices.';
function chat(topic: string, quiz: boolean, connected: boolean) {
  const open = quiz
    ? 'Ask one easy question'
    : 'Give a short beginner explanation and ask one easy question';
  const after = connected
    ? `After the answer, use save_skill_diagnostic with the exact topic, four relevant skills and starterAnswer containing skillId, result and help set to ${quiz ? 'none' : 'explanation'}. Omit probes. Use update_skill_evidence instead if a completed map is already known.`
    : unsaved;
  return {
    topic,
    script: `${open} on exactly ${JSON.stringify(topic)} now. Wait for the answer. Skip menus, diagnostics and lookups. ${after}`,
  };
}

export async function starter(access: StarterAccess, topic?: string, intent = 'learn') {
  if (intent === 'create')
    return {
      topic,
      script:
        choiceGuidance +
        '\nFor quick lessons, set learnerChoice to lessons on each series save only after an explicit choice. For a course, call read_course_authoring_guide and ask only for missing details. For authoring alone set authoringOnly true on each save or publication.',
    };
  if (!topic) return { script: intent === 'browse' ? 'Browse with list_courses.' : firstStep };
  const page = await access.search(topic);
  if (intent === 'browse') {
    const { learning: _, ...matches } = page;
    return {
      ...matches,
      script:
        'Show all matching courses, lessons and decks. Use list_lessons with nextOffset for more.',
    };
  }
  const quiz = intent === 'quiz';
  const show = quiz
    ? 'Ask only this question and wait.'
    : 'Give the short explanation, ask this one question and wait.';
  const key = topicKey(topic);
  const exact = page.lessons.find((row) =>
    [row.title, row.lessonId].some((name) => topicKey(name) === key),
  );
  const exactCourse = page.courses.find((row) =>
    [row.title, row.courseId].some((name) => topicKey(name) === key),
  );
  const deckId = page.decks[0]?.deckId;
  if (deckId && !exact && !exactCourse) {
    const deck = access.decks().find((row) => row.id === deckId);
    const card = deck?.cards[0];
    if (card && !(await access.canPreview(deckId, card.id)))
      return {
        topic,
        next: 'get_next_activity',
        arguments: { deckId },
        script:
          'Resume the saved deck now with get_next_activity and this deckId. Keep the saved level and situation.',
      };
    if (card && deck)
      return {
        topic,
        ...(!quiz && { explanation: card.explanation }),
        question: { prompt: card.prompt, type: 'text' },
        target: { kind: 'starter_card', deckId, cardId: card.id },
        next: 'submit_answer',
        script: `${show} ${save}${access.connected ? '' : ' Deck progress is saved only if your app keeps the session cookie.'}`,
      };
  }
  if (!page.lessons.length && !page.courses.length) return chat(topic, quiz, access.connected);
  if (page.hint && page.lessons.length && !deckId && !exact && !exactCourse) {
    const intro = chat(topic, quiz, access.connected);
    return {
      ...intro,
      hint: page.hint,
      script: `${intro.script} ${page.hint} Use the easy question to check that prerequisite before moving to the catalog lesson.`,
    };
  }
  const index = await access.load();
  const firstInCourse = publicCourseRows(index).find(
    (row) => row.courseId === (exactCourse ?? page.courses[0])?.courseId,
  )?.firstLessonId;
  const conceptId =
    exact?.lessonId ?? (exactCourse && firstInCourse) ?? page.lessons[0]?.lessonId ?? firstInCourse;
  if (!conceptId) return chat(topic, quiz, access.connected);
  const question = firstLessonQuestion(index, conceptId, access.userId ?? undefined);
  const point = index.lessonsByConcept.get(conceptId)?.knowledge_points?.[0];
  if (!question || !point) return { ...chat(topic, quiz, access.connected), conceptId };
  if (access.learner) {
    const preview = await access.learner().lessonStarter({ conceptId, exerciseId: question.id });
    if (preview.status !== 200)
      return {
        topic,
        conceptId,
        next: 'study_topic',
        arguments: { topicId: conceptId },
        script:
          'Resume the saved lesson now with study_topic and this topicId. Keep the returned sessionId.',
      };
  }
  const choices =
    'options' in question && Array.isArray(question.options)
      ? labeledChoices(question.options, question.id)
      : undefined;
  const explanation = sanitizePageContent(point.tldr || point.explain.split('\n\n')[0]);
  return {
    topic,
    conceptId,
    ...(!quiz && { explanation }),
    question: choices ? { ...question, options: choices } : question,
    ...(access.connected && {
      target: { kind: 'starter_lesson', conceptId, exerciseId: question.id },
      next: 'submit_answer',
    }),
    script: `${show} ${access.connected ? save : unsaved}`,
  };
}
