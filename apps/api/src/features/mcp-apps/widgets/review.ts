import { optionText } from '@open-academy/engine/api';
import { hostError, toolError } from './answer-error.js';
import {
  action,
  answerForm,
  card,
  listen,
  options,
  payload,
  type Result,
  request,
  sendAnswer,
  status,
} from './exercise-card.js';
import { element, meta, questionPrompt, rich, stageLabel, ui } from './exercise-copy.js';
import { classify, gradedReview, type Review, reviewFeedback } from './review-data.js';
import { checkReview, remember } from './review-progress.js';
import { app } from './shell.js';

function chat(label: string, message: string) {
  const button = action(label, () =>
    request(
      ui.sending,
      () =>
        app.sendMessage(
          {
            role: 'user',
            content: [{ type: 'text', text: message }],
          },
          options,
        ),
      (result) => {
        if (result.isError) throw new Error();
        button.remove();
        status.textContent = '';
      },
    ),
  );
  return button;
}

type Grade = NonNullable<ReturnType<typeof gradedReview>>;
let current: Review | undefined;
let lapse = false;
const answered = new Set<string>();

function gradeKey(grade: Grade) {
  if (grade.attemptId) return grade.attemptId;
  // Lesson targets identify the continuation, not the problem that was graded.
  const target = grade.nextReview?.target;
  return JSON.stringify(target?.kind === 'lesson' ? target : grade);
}

function reviewHeader(topic?: string | null) {
  return topic?.trim() ? `Review: ${topic.trim()}` : 'Review';
}

function title(turn: Review, inChat = false) {
  if (turn.stage === 'question' && !inChat) return reviewHeader(turn.title);
  const topic = turn.title || (turn.stage === 'lesson_question' ? turn.teaching?.title : undefined);
  return [turn.stage === 'question' ? 'Review' : 'Lesson', topic].filter(Boolean).join(' · ');
}

function front(turn: Review, previous?: HTMLElement) {
  status.textContent = '';
  current = turn;
  lapse = false;
  const { question, target } = turn;
  const active = element('section');
  active.className = 'question';
  card.replaceChildren(...(previous ? [previous, active] : [active]));
  active.append(
    meta(title(turn), turn.questionNumber, turn.totalQuestions),
    questionPrompt(question.prompt),
  );
  if (question.code) active.append(element('pre', question.code));
  const form = answerForm(question, ui.submit, target, reveal);
  const forget = action("I don't remember", () => {
    lapse = true;
    void sendAnswer({ target, dontRemember: true }, reveal).finally(() => {
      if (current === turn) lapse = false;
    });
  });
  forget.className = 'quiet';
  form.querySelector('footer')?.append(forget);
  active.append(form);
}

function currentQuestion(turn: Review) {
  const message = turn.stage === 'question' ? 'Show my current review question.' : ui.resume;
  return chat('Current question', message);
}

function stale(turn: Review) {
  status.textContent = '';
  const row = element('div');
  row.className = 'receipt';
  const jump = currentQuestion(turn);
  jump.className = 'quiet';
  row.append(
    element('span', title(turn)),
    element('span', 'This question is no longer current.'),
    jump,
  );
  card.replaceChildren(row);
  current = undefined;
}

function reveal(result: Result) {
  const data = payload(result);
  if (result.isError || data?.staleTarget) {
    const error = toolError(result.content, result.structuredContent);
    if (current && (error.stale || data?.staleTarget === true)) return stale(current);
    status.textContent = error.message;
    return;
  }
  if (data?.status === 'self_check_required') {
    current = undefined;
    card.replaceChildren();
    status.textContent = ui.gradingExplanation;
    return;
  }
  const grade = gradedReview(data);
  if (grade) return receipt(grade, current, lapse);
  if (data?.saved === true) {
    current = undefined;
    card.replaceChildren(chat(ui.continueChat, ui.resume));
  }
  const message = reviewFeedback(data, result.content);
  status.textContent = message ? hostError(message) : ui.retry;
}

function markChoices(turn: Review, grade: Grade) {
  const form = card.querySelector('form');
  if (!form) return false;
  const choices = element('div');
  choices.className = 'choices';
  let marked = false;
  const answers = grade.correctAnswer?.split('\n').map(optionText);
  for (const button of form.querySelectorAll<HTMLButtonElement>('button[data-id]')) {
    const id = button.dataset.id ?? '';
    const selected =
      !lapse &&
      !grade.dontRemember &&
      !grade.assisted &&
      button.getAttribute('aria-pressed') === 'true';
    const option = turn.question.options?.find((choice) => choice.id === id);
    const correct =
      grade.answerOptions?.correct?.includes(id) ??
      answers?.includes(optionText(option?.text ?? '')) ??
      (grade.outcome === 'correct' && selected);
    const row = element('div');
    row.className = 'choice';
    row.dataset.state = correct ? 'right' : selected ? 'wrong' : 'dim';
    const badge = button.querySelector('.badge');
    if (badge && (correct || selected)) {
      badge.textContent = correct ? '✓' : '×';
      badge.setAttribute('aria-label', correct ? 'Correct option' : 'Incorrect option');
    }
    if (correct) marked = true;
    row.append(...button.childNodes);
    choices.append(row);
  }
  form.replaceWith(choices);
  return marked;
}

function schedule(grade: Grade) {
  const days = Math.round((Date.parse(grade.nextReviewAt ?? '') - Date.now()) / 86400000);
  if (days > 0) return `Next review in ${days} ${days === 1 ? 'day' : 'days'}`;
  return grade.outcome === 'incorrect' || days <= 0 ? 'Coming back soon' : 'Review saved';
}

function renderGrade(grade: Grade, turn?: Review, forgot = false) {
  status.textContent = '';
  if (turn) remember(turn, grade.nextReview);
  answered.add(gradeKey(grade));
  current = undefined;
  const next = grade.nextReview;
  card.querySelector('.previous')?.remove();
  const marked = turn?.question.type === 'mc' && markChoices(turn, grade);
  if (!turn) {
    card.replaceChildren();
    if (grade.reviewTitle) card.append(element('header', reviewHeader(grade.reviewTitle)));
  } else if (turn.question.type !== 'mc') card.querySelector('form')?.remove();
  const expected = grade.correctAnswer || grade.exemplar;
  const outcome = forgot || grade.dontRemember || grade.assisted ? 'review' : grade.outcome;
  const line = element('div');
  line.className = 'outcome';
  const heading = element('h3');
  if (outcome === 'correct') heading.append(element('span', '✓'), ' Correct');
  else heading.textContent = outcome === 'review' ? '↺ Marked for review' : '× Incorrect';
  heading.dataset.outcome = outcome;
  line.append(heading);
  if (turn?.stage === 'question' || (!turn && (grade.nextReviewAt || next?.stage === 'question'))) {
    line.append(element('small', schedule(grade)));
  }
  if (grade.assisted) line.append(element('small', 'Assisted · No credit'));
  card.append(line);
  const feedback = grade.feedback?.trim();
  const prefix = feedback?.match(
    /^(correct|incorrect|marked for review)(?:\p{P}*[ \t]*(?=\r?\n|$)|[.!?…]+(?=\s))/iu,
  );
  const label = outcome === 'review' ? 'marked for review' : outcome;
  const explanation =
    prefix?.[1].toLowerCase() === label ? feedback?.slice(prefix[0].length).trim() : feedback;
  const solution = grade.solution?.trim();
  const explanations = new Set([explanation, solution === feedback ? undefined : solution]);
  for (const text of explanations) {
    if (text && text !== expected?.trim()) card.append(rich('p', text));
  }
  if (!marked && expected && !grade.retryAllowed) {
    const block = element('div');
    block.className = 'expected';
    block.append(element('small', 'Expected answer'), rich('p', expected));
    card.append(block);
  }
}

function receipt(grade: Grade, turn?: Review, forgot = false) {
  renderGrade(grade, turn, forgot);
  const next = grade.nextReview;
  if (!turn && next) {
    const previous = element('section');
    previous.className = 'previous';
    previous.append(...card.childNodes);
    return front(next, previous);
  }
  const footer = element('footer');
  footer.append(
    next
      ? action(grade.retryAllowed ? 'Try again' : 'Next question', () => front(next))
      : chat('Finish', ui.resume),
  );
  if (turn) {
    const discuss = chat(
      'Discuss in chat',
      `Help me understand this question from ${title(turn, true)}. “${turn.question.prompt.slice(0, 320)}”`,
    );
    discuss.className = 'quiet';
    footer.append(discuss);
  }
  card.append(footer);
}

function restore(turn: Review, grade?: Grade, continuing = false) {
  if (turn.stage !== 'question') return grade ? receipt(grade) : front(turn);
  current = undefined;
  card.replaceChildren();
  void request(
    ui.loadingReview,
    () => checkReview(turn, continuing),
    (live) => {
      if ('turn' in live) {
        if (grade && JSON.stringify(turn.target) === JSON.stringify(live.turn.target)) {
          return receipt({ ...grade, nextReview: live.turn });
        }
        return front(live.turn);
      }
      if (grade && !live.complete) {
        renderGrade(grade);
        card.append(currentQuestion(turn));
        return;
      }
      status.textContent = '';
      card.replaceChildren(element('header', reviewHeader(live.title)));
      if (live.complete) card.append(element('span', '✓ Review complete'));
      else card.append(element('span', '✓ Answer saved'), currentQuestion(turn));
    },
    ui.unavailableReview,
  );
}

status.textContent = ui.loadingReview;
listen(
  (result, pending, grading) => {
    status.textContent = '';
    try {
      const data = payload(result);
      if (data?.status === 'self_check_required') return reveal(result);
      if (result.isError || data?.staleTarget) {
        if (current) return reveal(result);
        card.replaceChildren(chat(ui.continueChat, ui.resume));
        status.textContent = result.isError
          ? toolError(result.content, result.structuredContent).message
          : ui.stale;
        return;
      }
      const grade = gradedReview(data);
      if (grade) {
        if (current && pending) return reveal(result);
        const turn = current;
        const explanation =
          grading &&
          turn?.stage === 'question' &&
          (!grade.nextReview ||
            (grade.nextReview.stage === 'question' &&
              grade.nextReview.sessionId === turn.sessionId));
        if (explanation) remember(turn, grade.nextReview);
        return grade.nextReview ? restore(grade.nextReview, grade, explanation) : receipt(grade);
      }
      const activity = classify(data);
      if (activity.type === 'review') return restore(activity.turn);
      current = undefined;
      card.replaceChildren(element('span', stageLabel(activity.stage)));
      if (activity.title) card.append(rich('h2', activity.title));
      card.append(chat(ui.continueChat, ui.resume));
    } catch {
      card.replaceChildren(chat(ui.continueChat, ui.resume));
      status.textContent = ui.unavailableReview;
    }
  },
  ui.unavailableReview,
  (result, busy) => {
    const data = payload(result);
    if (data?.reviewStatus !== undefined) return true;
    if (result.isError) return false;
    const grade = gradedReview(data);
    if (grade) {
      if (answered.has(gradeKey(grade))) return true;
      // Lesson notifications have no submitted problem ID. Only the direct RPC
      // reply is correlated to the pending lesson question.
      return busy && current?.stage === 'lesson_question';
    }
    if (!current || !busy) return false;
    if (!data) return true;
    if (data.status === 'self_check_required' || data.staleTarget) return false;
    // A replay of the original card must not invalidate the in-flight answer.
    if (typeof data.stage !== 'string') return true;
    const target = data.target;
    return (
      !!target &&
      typeof target === 'object' &&
      Object.entries(current.target).every(([key, value]) => Reflect.get(target, key) === value)
    );
  },
);
