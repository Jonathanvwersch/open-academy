import './review-host.js';
import { hostError, toolError } from './answer-error.js';
import {
  action,
  answerForm,
  awaitTutor,
  cancelPending,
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
import {
  classify,
  gradedReview,
  type Review,
  review,
  reviewDisplay,
  reviewFeedback,
} from './review-data.js';
import {
  advanced,
  announce,
  checkReview,
  newerCopy,
  type Question,
  remember,
  sameQuestion,
  saved,
  storageKey,
} from './review-progress.js';
import { app } from './shell.js';

const reviewComplete = '✓ Review complete';
const answerSaved = '✓ Answer saved';

async function sendChat(message: string) {
  try {
    const result = await app.sendMessage(
      { role: 'user', content: [{ type: 'text', text: message }] },
      options,
    );
    return !result.isError;
  } catch {
    return false;
  }
}

function chat(label: string, message: string, fallback?: 'saved' | 'complete') {
  const savedLabel = fallback === 'saved' ? element('span', answerSaved) : undefined;
  const button = action(label, () =>
    request(
      ui.sending,
      () => sendChat(message),
      (sent) => {
        if (sent) button.remove();
        else if (fallback === 'complete') button.replaceWith(element('span', reviewComplete));
        else if (savedLabel) {
          button.before(savedLabel);
          button.textContent = ui.continueChat;
        } else status.textContent = ui.retry;
      },
    ),
  );
  return button;
}

type Grade = NonNullable<ReturnType<typeof gradedReview>>;
let current: Review | undefined;
let pinned: Question | undefined;
let lapse = false;
const answered = new Set<string>();

function gradeKey(grade: Grade) {
  if (grade.attemptId) return grade.attemptId;
  // Lesson targets identify the continuation, not the problem that was graded.
  const target = grade.nextReview?.target;
  return JSON.stringify(target?.kind === 'lesson' ? target : grade);
}

function reviewHeader(topic?: string | null) {
  return topic?.trim() ? `Review · ${topic.trim()}` : 'Review';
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
    if (current?.stage === 'question') return awaitTutor(current.target);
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

function renderGrade(grade: Grade, turn?: Review, forgot = false) {
  status.textContent = '';
  if (turn?.stage === 'question') remember(turn.target);
  answered.add(gradeKey(grade));
  current = undefined;
  const { outcome, explanation } = reviewDisplay(grade, forgot);
  const line = element('div');
  line.className = 'outcome';
  const heading = element('h3');
  if (outcome === 'correct') heading.append(element('span', '✓'), ' Correct');
  else heading.textContent = outcome === 'review' ? "Marked as I don't remember" : '✕ Incorrect';
  heading.dataset.outcome = outcome;
  line.append(heading);
  if (grade.assisted) line.append(element('small', 'Assisted · No credit'));
  card.replaceChildren(line);
  if (explanation) card.append(rich('p', explanation));
}

function finish(grade: Grade, turn?: Review) {
  if (turn?.stage === 'lesson_question') return chat('Finish', ui.resume);
  // A saved answer can lack a continuation even when the activity is unfinished.
  const last = turn?.questionNumber !== undefined && turn.questionNumber === turn.totalQuestions;
  const completed = grade.activityCompleted ?? (grade.saved && last && !grade.retryAllowed);
  if (completed) return chat('Finish', ui.resume, 'complete');
  return chat('Finish', ui.resume, grade.saved ? 'saved' : undefined);
}

function continuation(grade: Grade, turn?: Review) {
  const next = grade.nextReview;
  if (!next) return finish(grade, turn);
  if (turn?.stage !== 'question')
    return action(grade.retryAllowed ? 'Try again' : 'Next question', () => front(next));
  if (
    grade.retryAllowed &&
    next.stage === 'question' &&
    sameQuestion(turn, next) &&
    advanced(turn, next)
  )
    return action('Try again', () => restore(next));
  return chat('Next question', 'Show my current review question.');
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
  footer.append(continuation(grade, turn));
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

function closed(turn: Question, message: string) {
  // A sibling receipt can arrive before this frame's answer RPC returns.
  cancelPending();
  current = undefined;
  card.replaceChildren(element('header', reviewHeader(turn.title)), element('span', message));
  if (message !== reviewComplete) card.append(currentQuestion(turn));
}

window.addEventListener('storage', (event) => {
  if (current?.stage !== 'question') return;
  const key = storageKey(current.target);
  if (event.key === key && saved(current.target)) closed(current, answerSaved);
  else if (newerCopy(event, key)) closed(current, 'Continued below');
});

function restore(turn: Review, grade?: Grade) {
  if (turn.stage !== 'question') return grade ? receipt(grade) : front(turn);
  pinned = turn;
  current = turn;
  announce(turn.target);
  card.replaceChildren();
  void request(
    ui.loadingReview,
    () => checkReview(turn),
    (state) => {
      if (state === 'complete') return closed(turn, reviewComplete);
      if (saved(turn.target)) {
        if (!grade) return closed(turn, answerSaved);
        renderGrade(grade);
        card.append(element('span', answerSaved), currentQuestion(turn));
        return;
      }
      if (state === 'continued') return closed(turn, 'Continued below');
      return grade ? receipt(grade) : front(turn);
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
      if (pinned) {
        if (grade && current && (pending || grading || grade.answeredTarget)) return reveal(result);
        return closed(pinned, 'Continued below');
      }
      if (grade) {
        if (grade.answeredTarget) remember(grade.answeredTarget);
        if (current && pending) return reveal(result);
        return grade.nextReview ? restore(grade.nextReview, grade) : receipt(grade);
      }
      const activity = classify(data);
      if (activity.type === 'review') return restore(activity.turn);
      current = undefined;
      if (activity.stage === 'no_due_cards') {
        card.replaceChildren(
          element('h2', 'No cards are due for this selection.'),
          chat('Show decks', 'Show my flashcard decks and how many cards are due in each.'),
        );
        return;
      }
      card.replaceChildren(element('span', stageLabel(activity.stage)));
      if (activity.title) card.append(rich('h2', activity.title));
      card.append(chat(ui.continueChat, ui.resume));
    } catch {
      card.replaceChildren(chat(ui.continueChat, ui.resume));
      status.textContent = ui.unavailableReview;
    }
  },
  ui.unavailableReview,
  (result, busy, grading) => {
    const data = payload(result);
    if (data?.reviewStatus !== undefined) return true;
    const grade = gradedReview(data);
    if (pinned) {
      // A chat handoff can be busy after the answer has already been saved.
      if (!current) return true;
      if (data?.staleTarget === true || data?.status === 'self_check_required') return false;
      if (result.isError) return !grading;
      const incoming = review.safeParse(data).data;
      if (incoming && storageKey(incoming.target) === storageKey(pinned.target)) {
        // Recheck a mounted replay without replacing the form or losing a draft.
        const turn = pinned;
        if (current === turn && !busy && !grading) {
          void checkReview(turn).then((state) => {
            if (current === turn && state !== 'unknown')
              closed(turn, state === 'complete' ? reviewComplete : 'Continued below');
          });
        }
        return true;
      }
      if (grade?.answeredTarget)
        return storageKey(grade.answeredTarget) !== storageKey(pinned.target);
      if (incoming && incoming.sessionId !== pinned.sessionId) return true;
      if (grade && answered.has(gradeKey(grade))) return true;
      if (grade && current && (busy || grading)) return false;
      return !incoming || !advanced(pinned, incoming);
    }
    if (result.isError) return false;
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
