import { type Exercise, submission } from './exercise.js';
import { element, rich, ui } from './exercise-copy.js';
import { app, ready } from './shell.js';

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
    status.textContent = ui.retry;
  }
}

export function answerForm(
  question: Exercise,
  label: string,
  target: Record<string, unknown>,
  receive: (result: Result) => void,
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
  const multiple = question.multi || question.type === 'explain';
  const choices =
    question.type === 'explain'
      ? question.rubric?.map(({ id, criterion }) => ({ id, text: criterion, label: '' }))
      : (question.fix_options ?? question.options);
  const selected = new Set<string>();
  if (multiple && choices?.length)
    form.append(element('p', question.type === 'explain' ? ui.ideas : ui.multi));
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
  form.append(element('button', label));
  form.onsubmit = (event) => {
    event.preventDefault();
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
    const call = submission(target, question, [...selected], input.value);
    request(ui.saving, () => app.callServerTool(call, options), receive);
  };
  return form;
}
export type Result = { structuredContent?: unknown; isError?: boolean; content?: unknown };

export function errorFeedback(result: Result) {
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
export function payload({ structuredContent }: Result) {
  return structuredContent && typeof structuredContent === 'object' && 'data' in structuredContent
    ? structuredContent.data
    : undefined;
}

export function listen(receive: (result: Result) => void, unavailable: string) {
  const waiting = window.setTimeout(() => {
    status.textContent = unavailable;
  }, options.timeout);
  app.ontoolresult = (result) => {
    window.clearTimeout(waiting);
    version++;
    lock(false);
    status.textContent = '';
    receive(result);
  };
  ready.catch(() => {
    status.textContent = unavailable;
  });
}
