import katex from 'katex';
import { renderTable, tableBlocks } from './markdown-table.js';

export const ui = {
  loadingReview: 'Loading review…',
  unavailableReview: 'Reopen the activity in chat.',
  activity: 'Study activity',
  resume: 'Continue with my current study activity in chat.',
  resumeReview: 'Continue with my reviews.',
  gradingExplanation: 'Grading your explanation in chat…',
  unavailable: 'Quiz unavailable. Reopen the lesson quiz in chat.',
  stale:
    'This question was already answered or is no longer current. Continue in chat for the current question.',
  sent: 'Your answer was sent to chat for confirmation.',
  unsent: 'Chat could not receive your answer. Copy it into chat.',
  noTools: 'This host does not support direct answer submission.',
  failed: 'The host could not submit your answer.',
  retry: 'Could not confirm the result. Try again or resume in chat.',
  line: 'Line number',
  answer: 'Your answer',
  sentToTutor: 'Sent to tutor for grading',
  tutorFailed: 'Could not send your answer to the tutor. Try again or answer in chat.',
  multi: 'Select all that apply',
  submit: 'Submit',
  selectFirst: 'Select an option first.',
  answerFirst: 'Enter your answer first.',
  positiveLine: 'Enter a positive line number.',
  saving: 'Saving answer…',
  saved: 'Answer saved',
  passed: 'Quiz passed',
  practice: 'More practice needed',
  continueMessage: 'Continue to my next lesson.',
  practiceMessage: 'Help me practise the missed steps and retry the lesson quiz.',
  continueLesson: 'Continue to next lesson',
  practiceAgain: 'Practise and retry',
  sending: 'Sending…',
  continueChat: 'Continue in chat',
  reviewAnswers: 'Review answers',
  loadingSolutions: 'Loading solutions…',
  correct: 'Correct',
  review: 'Review',
  grading: 'Grading quiz…',
  allSaved: 'All answers saved',
  finish: 'Finish quiz',
  question: 'Question',
  of: 'of',
  scoreUnit: 'correct',
  remaining: 'practice questions left',
  upNext: 'Up next',
  correctAnswer: 'Correct answer',
} as const;

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function renderMath(formula: string, displayMode = false) {
  const span = element('span');
  try {
    // Native MathML needs neither a stylesheet nor downloaded fonts.
    katex.render(formula, span, {
      displayMode,
      output: 'mathml',
      trust: false,
      maxSize: 10,
    });
    return span;
  } catch {
    const delimiter = displayMode ? '$$' : '$';
    return delimiter + formula + delimiter;
  }
}

export function rich(tag: 'p' | 'h2' | 'span', text: string) {
  const blocks = tableBlocks(text);
  if (blocks.length === 1 && typeof blocks[0] === 'string') return prose(tag, text);
  const container = element('div');
  container.className = 'table-content';
  for (const block of blocks) {
    container.append(
      typeof block === 'string' ? prose(tag, block) : renderTable(block, renderMath),
    );
  }
  return container;
}

function prose(tag: 'p' | 'h2' | 'span', text: string) {
  const node = element(tag);
  for (const part of text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g)) {
    if (!part.startsWith('$') || !part.endsWith('$') || part.length < 3) {
      node.append(part);
      continue;
    }
    const displayMode = part.startsWith('$$');
    const width = displayMode ? 2 : 1;
    node.append(renderMath(part.slice(width, -width), displayMode));
  }
  return node;
}

export const stageLabels = new Map([
  ['read', 'Lesson reading'],
  ['lesson_walkthrough', 'Lesson walkthrough'],
  ['lesson_question', 'Lesson check'],
  ['lesson_review', 'Lesson review'],
  ['lesson_quiz_ready', 'Lesson quiz ready'],
  ['lesson_quiz', 'Lesson quiz'],
  ['lesson_quiz_finished', 'Lesson quiz finished'],
  ['lesson_completed', 'Lesson complete'],
  ['lesson_step_finished', 'Lesson step complete'],
  ['explain_it_ready', 'Ready to explain'],
  ['explain_it', 'Explain it'],
  ['final_answer_saved', 'Answer saved'],
  ['question', 'Practice question'],
  ['reviews_paused', 'Reviews paused'],
  ['session_complete', 'Session complete'],
  ['session_ended', 'Session ended'],
  ['course_complete', 'Course complete'],
  ['timed_quiz_offer', 'Timed quiz available'],
  ['timed_quiz', 'Timed quiz'],
  ['lab', 'Lab'],
  ['paper', 'Paper reading'],
]);

export function stageLabel(stage?: string) {
  return stageLabels.get(stage ?? '') ?? ui.activity;
}

export function meta(title: string, current?: number, total?: number) {
  const row = element('header');
  const bar = element('progress');
  bar.max = total || 1;
  bar.value = current ?? 0;
  bar.setAttribute('aria-label', title);
  row.append(bar, element('span', title));
  if (current !== undefined && total) row.append(element('span', `${current} / ${total}`));
  return row;
}
