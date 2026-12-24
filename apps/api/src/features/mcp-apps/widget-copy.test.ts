import { readdirSync, readFileSync } from 'node:fs';
import { type DefaultTreeAdapterMap, parse } from 'parse5';
import { expect, test } from 'vitest';

function inspectHtml(html: string) {
  const copy: string[] = [];
  const external: string[] = [];
  function visit(node: DefaultTreeAdapterMap['node']) {
    if ('tagName' in node) {
      for (const { name, value } of node.attrs) {
        if (name === 'src' || (node.tagName === 'link' && name === 'href')) external.push(value);
        if (
          ['aria-label', 'title', 'alt', 'placeholder', 'aria-description'].includes(name) ||
          (node.tagName === 'input' && name === 'value')
        )
          copy.push(value);
      }
      if (node.tagName === 'script' || node.tagName === 'style') return;
      if ('content' in node) visit(node.content);
    }
    if ('value' in node) copy.push(node.value);
    if ('childNodes' in node) node.childNodes.forEach(visit);
  }
  visit(parse(html));
  return { copy, external };
}

test('copy inspection decodes labels and ignores code and non-display attributes', () => {
  const { copy } = inspectHtml(`<title>A:</title><style>body{color:red}</style>
    <script>const x = "—"</script><button data-url="https://example.org"
    aria-label="B&#58;" title="C&mdash;">D—</button>`);
  expect(copy.filter((text) => /[:—]/.test(text))).toEqual(['A:', 'B:', 'C—', 'D—']);
});

const generated = new URL('./generated/', import.meta.url);
const widgets = readdirSync(generated).filter((file) => file.endsWith('.html'));

test.each(widgets)('%s is self-contained and uses punctuation-safe copy', (file) => {
  const html = readFileSync(new URL(file, generated), 'utf8');
  const { copy, external } = inspectHtml(html);
  expect(html).toContain('<script type="module"');
  expect(external).toEqual([]);
  expect(copy.filter((text) => /[:—]/.test(text))).toEqual([]);
});
