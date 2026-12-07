import { repairTutorMarkdown } from '@academy/shared/tutor';
import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Markdown } from '../../apps/web/src/components/markdown.js';

test('lesson Markdown renders GFM tables', () => {
  const html = renderToStaticMarkup(
    createElement(Markdown, null, '| a | b |\n|---|---|\n| 1 | $x$ |'),
  );
  expect(html).toContain('<table>');
  expect(html).toContain('<td>1</td>');
  expect(html).toContain('katex');
});

test('trailing punctuation stays attached to inline math without changing code or display math', () => {
  const html = renderToStaticMarkup(
    createElement(Markdown, null, 'The slope is $-0.12$. Next, $p-1$, and `$x$.`\n\n$$\nx=1\n$$'),
  );
  expect(html.match(/class="math-trailing-punctuation"/g)).toHaveLength(2);
  expect(html).toContain('<span class="math-trailing-punctuation">.</span>');
  expect(html).toContain('<span class="sr-only">.</span> Next');
  expect(html).toContain('<span class="sr-only">,</span> and');
  expect(html).toContain('<code>$x$.</code>');
  expect(html).toContain('class="katex-display"');
});

test('repaired tutor Markdown renders malformed inline math without KaTeX errors', () => {
  const broken = 'slope is $$\\sigma(z)(1-\\sigma(z))$, so near $0$ or $1$.';
  const html = renderToStaticMarkup(
    createElement(
      Markdown,
      { wrapDisplayMath: true } as ComponentProps<typeof Markdown>,
      repairTutorMarkdown(broken),
    ),
  );
  const visibleHtml = html.replace(/<annotation\b[^>]*>[\s\S]*?<\/annotation>/g, '');

  expect(visibleHtml).not.toContain('katex-error');
  expect(visibleHtml).not.toContain('\\sigma');
});

test('backtick-wrapped tutor inline math renders as KaTeX, not code', () => {
  const message =
    '`$28$` is only the effect through the `$u$` route, and nudging `$x$` also changes `$v$`';
  const html = renderToStaticMarkup(createElement(Markdown, null, repairTutorMarkdown(message)));

  expect(html).toContain('class="katex"');
  expect(html).not.toContain('<code>');
});
