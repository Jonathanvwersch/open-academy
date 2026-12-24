import { element, rich } from './quiz-copy.js';
import { answerFor, quizData, review, type Summary, type Turn } from './quiz-data.js';
import { app, ready } from './shell.js';

function requiredElement(selector: string) {
  const node = document.querySelector<HTMLElement>(selector);
  if (!node) throw new Error('Missing quiz container');
  return node;
}
const card = requiredElement('#card');
const status = requiredElement('[role=status]');
const options = { timeout: 30000 };
const fallback = 'Quiz unavailable. Reopen the lesson quiz in chat.';
let version = 0;
let conceptId = '';
let busy = false;

function action(label: string, click: () => void) {
  const button = element('button', label);
  button.type = 'button';
  button.onclick = click;
  return button;
}

function lock(value: boolean) {
  busy = value;
  for (const control of card.querySelectorAll<
    HTMLButtonElement | HTMLInputElement | HTMLTextAreaElement
  >('button, input, textarea')) {
    control.disabled = value;
  }
}

// A later host notification supersedes a pending tool response.
async function request<T>(message: string, send: () => Promise<T>, show: (result: T) => void) {
  if (busy) return;
  const current = ++version;
  lock(true);
  status.textContent = message;
  try {
    const result = await send();
    if (current !== version) return;
    lock(false);
    status.textContent = '';
    show(result);
  } catch {
    if (current !== version) return;
    lock(false);
    status.textContent = 'Could not confirm the result. Try again or resume in chat.';
  }
}

function questionCard(turn: Turn) {
  const { question, questionNumber, totalQuestions, target } = turn;
  const progress = element('progress');
  progress.max = totalQuestions;
  progress.value = questionNumber;
  progress.setAttribute('aria-label', 'Quiz progress');
  const form = element('form');
  card.replaceChildren(
    element('strong', `Question ${questionNumber} of ${totalQuestions}`),
    progress,
    rich('h2', question.prompt),
  );
  if (question.code) card.append(element('pre', question.code));
  card.append(form);

  const input =
    question.type === 'numeric' || question.type === 'debug'
      ? element('input')
      : element('textarea');
  if (question.type !== 'mc') {
    input.maxLength = 8000;
    input.placeholder = question.type === 'debug' ? 'Line number' : 'Your answer';
    input.setAttribute('aria-label', input.placeholder);
    if (input instanceof HTMLInputElement)
      input.inputMode = question.type === 'debug' ? 'numeric' : 'decimal';
    if (input instanceof HTMLTextAreaElement) {
      input.oninput = () => {
        input.style.height = 'auto';
        input.style.height = `${input.scrollHeight + 2}px`;
      };
    }
    form.append(input);
  }
  const multiple = question.multi || question.type === 'explain';
  const choices =
    question.type === 'explain'
      ? question.rubric?.map(({ id, criterion }) => ({ id, text: criterion, label: '' }))
      : (question.fix_options ?? question.options);
  const selected = new Set<string>();
  if (multiple && choices)
    form.append(
      element(
        'p',
        question.type === 'explain'
          ? 'Select the ideas you included in your answer'
          : 'Select all that apply',
      ),
    );
  for (const choice of choices ?? []) {
    const button = rich('button', choice.label ? `${choice.label} · ${choice.text}` : choice.text);
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => {
      if (!multiple) {
        selected.clear();
        for (const other of form.querySelectorAll('[aria-pressed]'))
          other.setAttribute('aria-pressed', 'false');
      }
      if (selected.has(choice.id)) selected.delete(choice.id);
      else selected.add(choice.id);
      button.setAttribute('aria-pressed', String(selected.has(choice.id)));
    };
    form.append(button);
  }
  form.append(
    element('button', questionNumber === totalQuestions ? 'Submit and finish' : 'Submit answer'),
  );
  form.onsubmit = (event) => {
    event.preventDefault();
    if ((question.type === 'mc' || question.type === 'debug') && !selected.size) {
      status.textContent = 'Select an option first.';
      return;
    }
    if (question.type !== 'mc' && !input.value.trim()) {
      status.textContent = 'Enter your answer first.';
      return;
    }
    if (question.type === 'debug' && !/^[1-9]\d*$/.test(input.value.trim())) {
      status.textContent = 'Enter a positive line number.';
      return;
    }
    const answer = answerFor(question, [...selected], input.value);
    request(
      'Saving answer…',
      () =>
        app.callServerTool(
          {
            name: 'submit_answer',
            arguments: { target, answer },
          },
          options,
        ),
      receive,
    );
  };
  if (turn.feedback) card.append(rich('p', turn.feedback));
  if (turn.saved) status.textContent = 'Answer saved';
}

function summaryCard(data: Summary) {
  const { last, reviewRequired } = data.run.quiz;
  card.replaceChildren(
    element('h2', last.passed ? 'Quiz passed' : 'More practice needed'),
    element(
      'strong',
      `${Math.round(last.score * 100)}% · ${last.correctCount} of ${last.total} correct`,
    ),
  );
  for (const step of reviewRequired ?? []) {
    card.append(
      rich('p', `${step.title} · ${step.needed - step.answered} practice questions left`),
    );
  }
  if (data.nextLesson) card.append(rich('p', `Up next · ${data.nextLesson.title}`));
  else if (data.nextStep) card.append(rich('p', data.nextStep));
  if (data.nextLesson || !last.passed) {
    const text = last.passed
      ? 'Continue to my next lesson.'
      : 'Help me practise the missed steps and retry the lesson quiz.';
    const next = action(last.passed ? 'Continue to next lesson' : 'Practise and retry', () =>
      request(
        'Sending…',
        () => app.sendMessage({ role: 'user', content: [{ type: 'text', text }] }, options),
        (result) => {
          if (result.isError) throw new Error();
          next.remove();
          status.textContent = 'Continue in chat';
        },
      ),
    );
    card.append(next);
  }
  if (!last.passed || !conceptId) return;
  const solutions = action('Review answers', () =>
    request(
      'Loading solutions…',
      () =>
        app.callServerTool(
          {
            name: 'review_lesson_quiz',
            arguments: { conceptId, attemptId: last.attemptId },
          },
          options,
        ),
      (result) => {
        if (result.isError) throw new Error();
        const { items } = review.parse(payload(result));
        solutions.remove();
        items.forEach((item, index) => {
          const details = element('details');
          details.append(
            element(
              'summary',
              `Question ${index + 1} · ${item.correct === 1 ? 'Correct' : 'Review'}`,
            ),
            rich('p', item.exercise.prompt),
          );
          if (item.exercise.code) details.append(element('pre', item.exercise.code));
          if (item.yourAnswer) details.append(rich('p', `Your answer · ${item.yourAnswer}`));
          if (item.correctAnswer)
            details.append(rich('p', `Correct answer · ${item.correctAnswer}`));
          details.append(rich('p', item.solution));
          card.append(details);
        });
      },
    ),
  );
  card.append(solutions);
}

type Result = { structuredContent?: unknown; isError?: boolean; content?: unknown };

function errorFeedback(result: Result) {
  if (!result.isError || !Array.isArray(result.content)) return;
  const text = result.content[0]?.text;
  if (typeof text !== 'string') return;
  try {
    const feedback = JSON.parse(text)?.error;
    if (typeof feedback === 'string') return feedback;
  } catch {
    // Non-JSON host errors have no learner-facing feedback.
  }
}
function payload({ structuredContent }: Result) {
  return structuredContent && typeof structuredContent === 'object' && 'data' in structuredContent
    ? structuredContent.data
    : undefined;
}
function receive(result: Result) {
  const parsed = quizData.safeParse(payload(result));
  if (result.isError || !parsed.success) {
    const feedback = errorFeedback(result);
    if (feedback) {
      status.replaceChildren(rich('p', feedback));
      return;
    }
    status.textContent = card.childElementCount
      ? 'Could not confirm that action. Try again or resume in chat.'
      : fallback;
    return;
  }
  const data = parsed.data;
  if (data.stage === 'summary') return summaryCard(data);
  conceptId = data.conceptId;
  if (data.stage === 'lesson_quiz') return questionCard(data);
  const finish = () =>
    request(
      'Grading quiz…',
      () =>
        app.callServerTool(
          {
            name: 'finish_lesson_quiz',
            arguments: { conceptId: data.conceptId, activityId: data.activityId },
          },
          options,
        ),
      (result) => {
        if (!result.isError && quizData.safeParse(payload(result)).data?.stage !== 'summary')
          throw new Error();
        receive(result);
      },
    );
  card.replaceChildren(element('p', 'All answers saved'), action('Finish quiz', finish));
  finish();
}

const waiting = window.setTimeout(() => {
  status.textContent = fallback;
}, options.timeout);
app.ontoolresult = (result) => {
  window.clearTimeout(waiting);
  version++;
  lock(false);
  status.textContent = '';
  receive(result);
};
ready.catch(() => {
  status.textContent = fallback;
});
