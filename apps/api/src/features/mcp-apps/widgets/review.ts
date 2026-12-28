import './review-host.js';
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
import {
  classify,
  gradedReview,
  type Review,
  reviewDisplay,
  reviewFeedback,
} from './review-data.js';
import { checkReview, clearPreview, preview, remember, saved } from './review-progress.js';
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

function renderGrade(grade: Grade, turn?: Review, forgot = false) {
  status.textContent = '';
  if (turn) remember(turn, grade.nextReview);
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
      : finish(grade, turn),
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
  const progress = saved(turn, continuing);
  const cached = preview(turn, progress);
  if (cached) front(cached);
  else card.replaceChildren();
  // request locks the preview until the host confirms the active question.
  current = undefined;
  void request(
    cached ? '' : ui.loadingReview,
    () => checkReview(turn, progress),
    (live) => {
      if ('turn' in live) {
        if (cached && JSON.stringify(cached) === JSON.stringify(live.turn)) {
          current = cached;
          return;
        }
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
      if (live.complete) {
        clearPreview(turn, progress);
        card.append(element('span', reviewComplete));
      } else card.append(element('span', answerSaved), currentQuestion(turn));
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
