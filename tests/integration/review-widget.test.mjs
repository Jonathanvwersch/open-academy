// Run with node --test tests/integration/review-widget.test.mjs and installed Chromium.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium, expect } from '@playwright/test';

const html = readFileSync(
  new URL('../../apps/api/src/features/mcp-apps/generated/review.html', import.meta.url),
  'utf8',
);
const ref = { sessionId: 'session', activityId: 'activity' };
const target = { ...ref, kind: 'exercise', mode: 'review', exerciseId: 'q1', expectedAttempt: 1 };
const turn = {
  ...ref,
  stage: 'question',
  title: 'Data Leakage',
  kind: 'review',
  next: 'submit_answer',
  target,
  question: {
    id: 'q1',
    type: 'mc',
    prompt: 'Pick one',
    options: ['a', 'b', 'c'].map((id) => ({ id, text: `$${id}$` })),
  },
};
let browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

async function openReview(t, data, reply = {}) {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent('<iframe sandbox="allow-scripts" width="600" height="800"></iframe>');
  await page.evaluate(
    ({ html, data, reply }) => {
      const frame = document.querySelector('iframe');
      window.calls = [];
      window.onmessage = ({ data: { id, method, params } }) => {
        const post = (body) => frame.contentWindow.postMessage({ jsonrpc: '2.0', ...body }, '*');
        if (method === 'ui/initialize') {
          post({
            id,
            result: {
              protocolVersion: params.protocolVersion,
              hostInfo: { name: 'review-test', version: '1' },
              hostCapabilities: { serverTools: reply ? {} : undefined, message: { text: {} } },
              hostContext: { styles: { variables: { '--color-background-info': 'transparent' } } },
            },
          });
        } else if (method === 'ui/notifications/initialized') {
          post({
            method: 'ui/notifications/tool-result',
            params: { content: [], structuredContent: { data } },
          });
        } else if (method === 'tools/call' || method === 'ui/message') {
          window.calls.push({ method, params });
          post({ id, ...(method === 'tools/call' ? reply : { result: {} }) });
        }
      };
      frame.srcdoc = html;
    },
    { html, data, reply },
  );
  return { frame: page.frameLocator('iframe'), calls: () => page.evaluate(() => window.calls) };
}

test('sandboxed math choices visibly select and submit the original option id', async (t) => {
  const { frame, calls } = await openReview(t, turn, {
    result: { content: [], structuredContent: { data: { outcome: 'correct' } } },
  });
  await expect(frame.locator('header')).toHaveText('Review: Data Leakage');
  const choices = frame.locator('[aria-pressed]');
  await choices.first().click();
  const third = choices.nth(2);
  await third.locator('.katex').click();
  await expect(choices.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(third).toHaveAttribute('aria-pressed', 'true');
  await expect(third).toHaveCSS('background-color', 'rgb(233, 236, 227)');
  await expect(third.locator('.badge')).toHaveText('C');
  await frame.getByText('Submit').click();
  await expect(frame.getByText('Correct')).toBeVisible();
  const [call] = await calls();
  assert.equal(call.method, 'tools/call');
  assert.equal(call.params.name, 'submit_answer');
  assert.deepEqual(call.params.arguments, { target, answer: 'c' });
});

test('a chat grade shows the receipt and an actionable explanation with lapse support', async (t) => {
  const next = { ...target, exerciseId: 'q2' };
  const { frame, calls } = await openReview(
    t,
    {
      ...turn,
      status: 'graded',
      reviewTitle: 'Vectors',
      outcome: 'correct',
      feedback: 'Well done',
      question: { id: 'q2', type: 'explain', prompt: 'Explain why' },
      target: next,
    },
    { result: { isError: true, content: [{ type: 'text', text: '{"staleTarget":true}' }] } },
  );
  await expect(frame.locator('header')).toHaveText(['Review: Vectors', 'Review: Data Leakage']);
  await expect(frame.getByText('Well done')).toBeVisible();
  await expect(frame.getByText('Explain why')).toBeVisible();
  await expect(frame.getByRole('textbox')).toBeVisible();
  await frame.getByText("I don't remember").click();
  await expect(frame.getByText('✓ Review: Data Leakage')).toBeVisible();
  await expect(frame.getByText('Submit')).toHaveCount(0);
  const sent = await calls();
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].params.arguments, { target: next, dontRemember: true });
});

test('non-review submissions hand off to chat', async (t) => {
  const { frame } = await openReview(t, { stage: 'lesson_quiz', saved: true });
  await expect(frame.getByText('Lesson quiz')).toBeVisible();
  await expect(frame.getByText('Continue in chat')).toBeVisible();
  await expect(frame.locator('form')).toHaveCount(0);
});

test('failed tool requests show the host error and send the selected answer to chat', async (t) => {
  const { frame, calls } = await openReview(t, turn, {
    error: { code: -32601, message: 'Unavailable: tools — disabled' },
  });
  await frame.locator('[aria-pressed]').nth(2).click();
  await frame.getByText('Submit').click();
  const status = frame.getByRole('status');
  await expect(status).toContainText('sent to chat');
  await expect(status).toContainText('Unavailable tools disabled');
  await expect(status).not.toContainText(/[:—]/);
  const [, message] = await calls();
  assert.equal(message.method, 'ui/message');
  assert.match(message.params.content[0].text, /q1.*\nc$/);
});

test('chat-only hosts receive the explanation without waiting for a tool timeout', async (t) => {
  const { frame, calls } = await openReview(
    t,
    {
      ...turn,
      question: { id: 'q1', type: 'explain', prompt: 'Explain why' },
    },
    null,
  );
  await frame.getByRole('textbox').fill('My explanation');
  await frame.getByText('Submit').click();
  await expect(frame.getByRole('status')).toHaveText('Sent to tutor for grading');
  const sent = await calls();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].method, 'ui/message');
  assert.match(sent[0].params.content[0].text, /My explanation/);
});
