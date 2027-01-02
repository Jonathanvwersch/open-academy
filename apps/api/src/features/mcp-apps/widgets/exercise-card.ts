import { optionText } from '@open-academy/engine/api';
import { attemptKey, chatAnswer, hostError, toolError } from './answer-error.js';
import { type Exercise, submission } from './exercise.js';
import { element, rich, ui } from './exercise-copy.js';
import { payload, type Result } from './payload.js';
import { app, ready } from './shell.js';

export { payload, type Result } from './payload.js';

function requiredElement(selector: string) {
  const node = document.querySelector<HTMLElement>(selector);
  if (!node) throw new Error('Missing card container');
  return node;
}
export const card = requiredElement('#card');
export const status = requiredElement('[role=status]');
export const options = { timeout: 30000 };
let version = 0;
let busy = false;
let gradingTarget: Record<string, unknown> | undefined;

export function action(label: string, click: () => void) {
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
export async function request<T>(
  message: string,
  send: () => Promise<T>,
  show: (result: T) => void,
  failure: string = ui.retry,
) {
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
    gradingTarget = undefined;
    status.textContent = failure;
  }
}

export function answerForm(
  question: Exercise,
  label: string,
  target: Record<string, unknown>,
  receive: (result: Result) => void,
  onSent?: () => void,
) {
  const form = element('form');
  const input =
    question.type === 'numeric' || question.type === 'debug'
      ? element('input')
      : element('textarea');
  if (question.type !== 'mc') {
    input.maxLength = 8000;
    input.placeholder = question.type === 'debug' ? ui.line : ui.answer;
    input.setAttribute('aria-label', input.placeholder);
    if (question.type === 'debug') input.inputMode = 'numeric';
    if (input instanceof HTMLTextAreaElement) {
      input.oninput = () => {
        input.style.height = 'auto';
        input.style.height = `${input.scrollHeight + 2}px`;
      };
    }
    form.append(input);
  }
  const multiple = question.multi;
  const choices =
    question.type === 'explain' ? undefined : (question.fix_options ?? question.options);
  const selected = new Set<string>();
  if (multiple && choices?.length) form.append(element('p', ui.multi));
  for (const [index, choice] of (choices ?? []).entries()) {
    const button = element('button');
    button.dataset.id = choice.id;
    const badge = element('span', String.fromCharCode(65 + index));
    badge.className = 'badge';
    button.append(badge, rich('span', optionText(choice.text)));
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
  const submit = () => {
    if ((question.type === 'mc' || question.type === 'debug') && !selected.size) {
      status.textContent = ui.selectFirst;
      return;
    }
    if (question.type !== 'mc' && !input.value.trim()) {
      status.textContent = ui.answerFirst;
      return;
    }
    if (question.type === 'debug' && !/^[1-9]\d*$/.test(input.value.trim())) {
      status.textContent = ui.positiveLine;
      return;
    }
    if (question.type === 'explain') {
      if (busy || gradingTarget) return;
      const text = `Grade my explanation for the same current question and attempt (${attemptKey(target)}). My answer is\n${input.value.trim()}`;
      gradingTarget = target;
      void request(
        ui.sending,
        () => app.sendMessage({ role: 'user', content: [{ type: 'text', text }] }, options),
        (result) => {
          if (result.isError) throw new Error();
          lock(true);
          status.textContent = ui.sentToTutor;
          onSent?.();
        },
        ui.tutorFailed,
      );
      return;
    }
    const call = submission(target, question, [...selected], input.value);
    sendAnswer(call.arguments, receive);
  };
  // Sandboxed hosts may block native submission before firing submit.
  const footer = element('footer');
  footer.append(action(label, submit));
  form.append(footer);
  form.onsubmit = (event) => {
    event.preventDefault();
    submit();
  };
  return form;
}

export function errorFeedback(result: Result) {
  if (result.isError) return toolError(result.content, result.structuredContent).message;
}

export function sendAnswer(
  args: { target: Record<string, unknown>; answer?: unknown; dontRemember?: true },
  receive: (result: Result) => void,
) {
  return request(
    ui.saving,
    async () => {
      const current = version;
      let message: string;
      try {
        if (!app.getHostCapabilities()?.serverTools) throw new Error(ui.noTools);
        const result = await app.callServerTool(
          args.dontRemember && args.target.kind === 'lesson'
            ? {
                name: 'explain_lesson_problem',
                arguments: {
                  activityId: args.target.activityId,
                  conceptId: args.target.conceptId,
                  problemId: args.target.problemId,
                },
              }
            : { name: 'submit_answer', arguments: args },
          options,
        );
        if (!result.isError) return { result };
        const error = toolError(result.content, result.structuredContent);
        if (!error.host) return { result };
        message = error.message;
      } catch (error) {
        message = hostError(error);
      }
      if (current !== version) return;
      const text = chatAnswer(args.target, args.dontRemember ? "I don't remember" : args.answer);
      status.textContent = message;
      try {
        const response = await app.sendMessage(
          { role: 'user', content: [{ type: 'text', text }] },
          options,
        );
        if (!response.isError) return { message, sent: true };
      } catch {
        // A host can lack both tools and chat support.
      }
      return { message, sent: false, text };
    },
    (response) => {
      if (!response) return;
      if (response.result) {
        receive(response.result);
        return;
      }
      if (response.sent) {
        if (args.target.mode === 'review') awaitTutor(args.target);
        else card.replaceChildren();
      }
      status.textContent = [response.message, response.sent ? ui.sent : ui.unsent, response.text]
        .join(' ')
        .trim();
    },
  );
}

export function awaitTutor(target: Record<string, unknown>) {
  gradingTarget = target;
  lock(true);
  status.textContent = ui.gradingExplanation;
}

export function cancelPending() {
  gradingTarget = undefined;
  version++;
  lock(false);
  status.textContent = '';
}

export function listen(
  receive: (result: Result, pending: boolean, grading: boolean) => void,
  unavailable: string,
  ignore?: (result: Result, busy: boolean, grading: boolean) => boolean,
) {
  const waiting = window.setTimeout(() => {
    status.textContent = unavailable;
  }, options.timeout);
  const handleResult = (result: Result) => {
    window.clearTimeout(waiting);
    // A replay must not reopen an explanation already sent to chat.
    const target = gradingTarget && payload(result)?.target;
    if (
      gradingTarget &&
      !result.isError &&
      target &&
      typeof target === 'object' &&
      Object.entries(gradingTarget).every(([key, value]) => Reflect.get(target, key) === value)
    )
      return;
    const grading = !!gradingTarget;
    const pending = busy && !grading;
    if (ignore?.(result, pending, grading)) return;
    cancelPending();
    receive(result, pending, grading);
  };
  app.ontoolresult = handleResult;
  ready.catch(() => {
    status.textContent = unavailable;
  });
  return handleResult;
}
