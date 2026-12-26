import { action, card, listen, options, payload, request, status } from './exercise-card.js';
import { element, meta, ui } from './exercise-copy.js';
import { copy, type Summary, summary } from './progress-data.js';
import { app } from './shell.js';

function render({ heading, metrics, courses = [], streakDays, lesson, action: primary }: Summary) {
  const [done, total] = courses.reduce(
    ([done, total], course) => [done + course.done, total + course.total] as const,
    [0, 0] as readonly [number, number],
  );
  const single = courses.length === 1;
  const scope = single ? courses[0].title : copy.all;
  const header = meta(courses.length ? `${copy.progress} · ${scope}` : copy.progress, done, total);
  // The course bar already exposes the single-course value to assistive technology.
  if (single || !total) header.querySelector('progress')?.setAttribute('aria-hidden', 'true');
  const overview = element('div');
  overview.append(element('h2', heading));
  if (streakDays !== undefined) overview.append(element('small', `${streakDays}-${copy.streak}`));
  card.replaceChildren(header, overview);
  if (metrics) {
    const list = element('dl');
    for (const [label, value] of metrics) {
      const item = element('div');
      item.append(element('dt', label), element('dd', String(value)));
      list.append(item);
    }
    card.append(list);
  }
  for (const { title, done, total, mastery } of courses) {
    const row = element('section');
    if (!single) {
      const line = element('div');
      line.append(element('strong', title), element('small', `${done} / ${total}`));
      row.append(line);
    }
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
