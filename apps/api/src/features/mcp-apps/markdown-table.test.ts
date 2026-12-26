import { expect, test } from 'vitest';
import { tableBlocks } from './widgets/markdown-table.js';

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
