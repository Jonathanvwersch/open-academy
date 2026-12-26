import { toolError } from './answer-error.js';
import {
  action,
  answerForm,
  card,
  errorFeedback,
  listen,
  options,
  payload,
  type Result,
  request,
  sendAnswer,
  status,
} from './exercise-card.js';
import { element, rich, stageLabel, ui } from './exercise-copy.js';
import { classify, gradedReview, type Review, reviewFeedback } from './review-data.js';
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
        status.textContent = ui.continueChat;
      },
    ),
  );
  return button;
}

function heading(text: string) {
  const node = element('strong', text);
  node.className = 'eyebrow';
  return node;
}

function front(turn: Review, append = false) {
  const { question, target, title } = turn;
  if (!append) card.replaceChildren();
  card.append(heading(ui.review));
  if (title) card.append(rich('p', title));
  card.append(rich('h2', question.prompt));
  if (question.code) card.append(element('pre', question.code));
  const lapse = action("I don't remember", () =>
    sendAnswer({ target, dontRemember: true }, reveal),
  );
  lapse.className = 'lapse';
  card.append(answerForm(question, ui.submit, target, reveal), lapse);
}

function reveal(result: Result) {
  const data = payload(result);
  if (
    !result.isError &&
    data &&
    typeof data === 'object' &&
    'status' in data &&
    data.status === 'self_check_required'
  ) {
    status.textContent = ui.selfCheck;
    return;
  }
  const grade = result.isError ? undefined : gradedReview(data);
  if (!grade) {
    const error = result.isError ? toolError(result.content) : undefined;
    status.textContent = error?.message ?? reviewFeedback(data, result.content) ?? ui.retry;
    if (error?.stale) {
      card.replaceChildren(chat(ui.continueChat, ui.resumeReview));
      return;
    }
    if (!card.querySelector('.lapse + button')) card.append(chat(ui.continueChat, ui.resumeReview));
    return;
  }
  receipt(grade, false);
}

function receipt(grade: NonNullable<ReturnType<typeof gradedReview>>, topLevel: boolean) {
  const next = grade.nextReview;
  const outcome = element('h2', grade.outcome === 'correct' ? ui.correct : ui.incorrect);
  outcome.dataset.outcome = grade.outcome;
  card.replaceChildren(heading(topLevel ? ui.saved : ui.review), outcome);
  if (grade.feedback) card.append(rich('p', grade.feedback));
  if (grade.correctAnswer)
    card.append(element('strong', ui.correctAnswer), rich('p', grade.correctAnswer));
  const solution = grade.solution || (!grade.correctAnswer && grade.exemplar);
  if (solution && solution !== grade.correctAnswer)
    card.append(element('strong', ui.solution), rich('p', solution));
  if (next && topLevel) return front(next, true);
  if (next) {
    card.append(action(grade.retryAllowed ? ui.retryReview : ui.nextReview, () => front(next)));
  } else {
    card.append(
      chat(
        grade.retryAllowed ? ui.retryReview : ui.continue,
        topLevel ? ui.resume : ui.resumeReview,
      ),
    );
  }
}

status.textContent = ui.loadingReview;
listen((result) => {
  try {
    if (result.isError) throw new Error();
    const data = payload(result);
    const grade = gradedReview(data);
    if (grade) return receipt(grade, true);
    if (
      data &&
      typeof data === 'object' &&
      'status' in data &&
      data.status === 'self_check_required'
    ) {
      card.replaceChildren(element('p', ui.selfCheck), chat(ui.continueChat, ui.resume));
      return;
    }
    const activity = classify(data);
    if (activity.type === 'review') return front(activity.turn);
    const stage = stageLabel(activity.stage);
    card.replaceChildren(heading(stage));
    if (activity.title) card.append(rich('h2', activity.title));
    card.append(chat(ui.continueChat, ui.resume));
  } catch {
    card.replaceChildren(chat(ui.continueChat, ui.resume));
    status.textContent = errorFeedback(result) ?? ui.unavailableReview;
  }
}, ui.unavailableReview);
