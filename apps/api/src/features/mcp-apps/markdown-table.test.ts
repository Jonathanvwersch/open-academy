import { expect, test } from 'vitest';
import { proseNodes, tableBlocks } from './widgets/markdown-table.js';

test('recognizes GFM tables without outer pipes and preserves surrounding prose', () => {
  const blocks = tableBlocks(
    'Before $x$\r\n\r\nA | B\r\n--- | ---:\r\na\\|b | **$x$**\r\n\r\nAfter',
  );
  expect(blocks).toMatchObject([
    'Before $x$',
    {
      type: 'table',
      align: [null, 'right'],
      children: [
        { type: 'tableRow' },
        {
          children: [
            { children: [{ type: 'text', value: 'a|b' }] },
            { children: [{ type: 'strong', children: [{ type: 'inlineMath', value: 'x' }] }] },
          ],
        },
      ],
    },
    'After',
  ]);
});

test.each([
  '| A | B |\n| --- |\n| 1 | 2 |',
  '~~~\n| A | B |\n| --- | --- |\n~~~',
  'a | b\nnot a delimiter',
])('leaves non-table text intact for %s', (source) => {
  expect(tableBlocks(source)).toEqual([source]);
});

test('keeps math delimiters inside code literal and preserves surrounding prose', () => {
  expect(proseNodes('Use `ln($x$)` or ``a`b`` with $0 < p < 1$, then $$x^2$$.')).toMatchObject([
    { type: 'text', value: 'Use ' },
    { type: 'inlineCode', value: 'ln($x$)' },
    { type: 'text', value: ' or ' },
    { type: 'inlineCode', value: 'a`b' },
    { type: 'text', value: ' with ' },
    { type: 'inlineMath', value: '0 < p < 1' },
    { type: 'text', value: ', then ' },
    { type: 'math', value: 'x^2' },
    { type: 'text', value: '.' },
  ]);
});

test('preserves escaped and unmatched backticks, HTML and line breaks around display math', () => {
  const before = '<img src=x> \\`literal\\`';
  expect(proseNodes(`${before}\n\n$$\n\\frac{1}{2}\n$$\n\nend \``)).toMatchObject([
    { type: 'text', value: `${before}\n\n` },
    { type: 'math', value: '\\frac{1}{2}' },
    { type: 'text', value: '\n\nend `' },
  ]);
});

test.each([
  ['$$x^2\n$$', 'x^2'],
  ['$$x^2\n+ y^2$$', 'x^2\n+ y^2'],
  ['$$x^2\r\n+ y^2\r\n$$', 'x^2\r\n+ y^2'],
  ['$$\n\\frac{1}{2}\n$$', '\\frac{1}{2}'],
])('preserves the full display formula in %s', (source, value) => {
  expect(proseNodes(source)).toEqual([{ type: 'math', value }]);
});

test.each(['$$x^2\n\nThen Solve for y.', '$$x^2\n$', '$$x^2\n$$$', '$$'])(
  'keeps unmatched display delimiters literal in %s',
  (source) => {
    expect(proseNodes(source)).toEqual([{ type: 'text', value: source }]);
  },
);

test('keeps display delimiters inside inline code literal', () => {
  expect(proseNodes('`$$x^2$$`')).toMatchObject([{ type: 'inlineCode', value: '$$x^2$$' }]);
});

test('GFM cells parse paired dollars as inline math and leave unmatched dollars literal', () => {
  expect(tableBlocks('A | B\n--- | ---\n$$x$$ | $$y')).toMatchObject([
    {
      type: 'table',
      children: [
        { type: 'tableRow' },
        {
          children: [
            { children: [{ type: 'inlineMath', value: 'x' }] },
            { children: [{ type: 'text', value: '$$y' }] },
          ],
        },
      ],
    },
  ]);
});

test.each([
  ['> $$\n> x^2\n> $$', '> ', 'x^2'],
  ['> $$x^2\n> + y^2\n> $$', '> ', 'x^2\n+ y^2'],
  ['- $$x^2\n  + y^2\n  $$', '- ', 'x^2\n+ y^2'],
  ['> $$\\{x\\}\n> > 0\n> $$', '> ', '\\{x\\}\n> 0'],
  ['> Given $$x +\n> y$$', '> Given ', 'x +\ny'],
])('excludes Markdown container prefixes from display math in %s', (source, prefix, value) => {
  expect(proseNodes(source)).toEqual([
    { type: 'text', value: prefix },
    { type: 'math', value },
  ]);
});
