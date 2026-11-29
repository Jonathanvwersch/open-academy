import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Markdown } from './markdown.js';

test.each([
  [
    `"The residual meets u's line at a right angle."`,
    'The residual meets u&#x27;s line at a right angle.',
  ],
  [
    `'The point marked "p" is the projection.'`,
    'The point marked &quot;p&quot; is the projection.',
  ],
])('preserves the full SVG description from %s', (description, expected) => {
  const source = [
    '```svg',
    `<svg xmlns="http://www.w3.org/2000/svg" aria-label=${description}></svg>`,
    '```',
  ].join('\n');

  const html = renderToStaticMarkup(createElement(Markdown, null, source));

  expect(html).toContain(`alt="${expected}"`);
});
