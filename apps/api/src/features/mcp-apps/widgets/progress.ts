import { action, card, listen, options, payload, request, status } from './exercise-card.js';
import { element, meta, ui } from './exercise-copy.js';
import { copy, type Summary, summary } from './progress-data.js';
import { app } from './shell.js';

function render({ heading, metrics, courses, lesson, action: primary }: Summary) {
  const totals = courses?.reduce(
    ([done, total], course) => [done + course.done, total + course.total] as const,
    [0, 0] as readonly [number, number],
  );
  card.replaceChildren(meta('Progress', totals?.[0], totals?.[1]), element('h2', heading));
  if (metrics) {
    const list = element('dl');
    for (const [label, value] of metrics) {
      const item = element('div');
      item.append(element('dt', label), element('dd', String(value)));
      list.append(item);
    }
    card.append(list);
  }
  for (const { title, done, total, mastery } of courses ?? []) {
    const row = element('section');
    const line = element('div');
    line.append(element('strong', title), element('span', `${done} / ${total}`));
    row.append(line);
    if (total) {
      const bar = element('progress');
      bar.setAttribute('aria-label', title);
      bar.max = total;
      bar.value = done;
      row.append(bar);
    }
    if (mastery.length) row.append(element('small', mastery.join(' · ')));
    card.append(row);
  }
  if (lesson) {
    const next = element('div');
    next.append(element('small', copy.lesson), element('p', lesson));
    card.append(next);
  }
  if (!primary) return;
  const button = action(primary.label, () =>
    request(
      ui.sending,
      () =>
        app.sendMessage(
          {
            role: 'user',
            content: [{ type: 'text', text: primary.message }],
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
  card.append(button);
}

status.textContent = copy.loading;
listen((result) => {
  try {
    if (result.isError) throw new Error();
    render(summary(payload(result)));
  } catch {
    card.replaceChildren();
    status.textContent = copy.unavailable;
  }
}, copy.unavailable);
