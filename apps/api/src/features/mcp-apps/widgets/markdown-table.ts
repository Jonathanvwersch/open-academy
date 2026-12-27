import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { mathFromMarkdown } from 'mdast-util-math';
import { gfm } from 'micromark-extension-gfm';
import { math } from 'micromark-extension-math';

type Block = ReturnType<typeof fromMarkdown>['children'][number];
type Table = Extract<Block, { type: 'table' }>;
type Cell = Table['children'][number]['children'][number];

type Inline = Cell['children'][number] | Extract<Block, { type: 'math' }>;

function parse(source: string) {
  return fromMarkdown(source, {
    extensions: [gfm(), math()],
    mdastExtensions: [gfmFromMarkdown(), mathFromMarkdown()],
  });
}

export function tableBlocks(source: string): (string | Table)[] {
  if (!source.includes('|') || !source.includes('\n')) return [source];
  const root = parse(source);
  const blocks: (string | Table)[] = [];
  let offset = 0;
  for (const node of root.children) {
    if (node.type !== 'table') continue;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) continue;
    const before = source.slice(offset, start).trimEnd();
    if (before) blocks.push(before);
    blocks.push(node);
    offset = end;
  }
  if (!blocks.length) return [source];
  const after = source.slice(offset).trimStart();
  if (after) blocks.push(after);
  return blocks;
}

// Preserve literal prose, including HTML and whitespace, around the supported spans.
export function proseNodes(source: string) {
  const nodes: Inline[] = [];
  let offset = 0;
  function visit(node: Block | Inline) {
    if (node.type === 'inlineCode' || node.type === 'inlineMath' || node.type === 'math') {
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (start === undefined || end === undefined) return;
      let span: Inline = node;
      if (node.type !== 'inlineCode' && source.startsWith('$$', start)) {
        // Flow math accepts EOF as a closing fence. Keep unmatched delimiters literal.
        const raw = source.slice(start, end).trimEnd();
        const fence = raw.match(/^\$+/)?.[0];
        if (
          !fence ||
          raw.length < 2 * fence.length ||
          !raw.endsWith(fence) ||
          raw.at(-fence.length - 1) === '$'
        )
          return;
        // The parser strips quote and list prefixes from the body. Restore only the
        // opening line from source since flow metadata also unescapes LaTeX.
        let value = node.value;
        if (node.type === 'math') {
          const opening = raw.slice(fence.length).match(/^[^\r\n]*(?:\r\n?|\n)/)?.[0] ?? '';
          // A closing delimiter on the last formula line remains in the parsed body.
          if (value.trimEnd().endsWith(fence)) value = value.trimEnd().slice(0, -fence.length);
          value = opening + value;
        }
        span = { type: 'math', value: value.trim() };
      }
      if (start > offset) nodes.push({ type: 'text', value: source.slice(offset, start) });
      nodes.push(span);
      offset = end;
    } else if ('children' in node) {
      node.children.forEach(visit);
    }
  }
  if (/[`$]/.test(source)) parse(source).children.forEach(visit);
  if (offset < source.length) nodes.push({ type: 'text', value: source.slice(offset) });
  return nodes;
}

type RenderMath = (formula: string, displayMode?: boolean) => Node | string;

export function appendInline(parent: HTMLElement, nodes: Inline[], renderMath: RenderMath) {
  let consumed = 0;
  for (const [index, node] of nodes.entries()) {
    // Only create known formatting elements. Keep HTML literal and discard link targets.
    switch (node.type) {
      case 'strong':
      case 'emphasis':
      case 'delete': {
        const tag = node.type === 'strong' ? 'strong' : node.type === 'emphasis' ? 'em' : 'del';
        const child = document.createElement(tag);
        appendInline(child, node.children, renderMath);
        parent.append(child);
        break;
      }
      case 'inlineCode': {
        const code = document.createElement('code');
        code.textContent = node.value;
        parent.append(code);
        break;
      }
      case 'math':
        parent.append(renderMath(node.value, true));
        break;
      case 'inlineMath': {
        const math = renderMath(node.value);
        const next = nodes[index + 1];
        const suffix = next?.type === 'text' && next.value.match(/^[,.;:?!)]+/)?.[0];
        if (suffix && typeof math !== 'string') {
          const group = document.createElement('span');
          group.className = 'math-with-punctuation';
          group.append(math, suffix);
          parent.append(group);
          consumed = suffix.length;
        } else parent.append(math);
        break;
      }
      case 'link':
      case 'linkReference':
        appendInline(parent, node.children, renderMath);
        break;
      case 'image':
      case 'imageReference':
        parent.append(node.alt ?? '');
        break;
      case 'html':
      case 'text':
        parent.append(node.value.slice(consumed));
        consumed = 0;
        break;
    }
  }
}

export function renderTable(block: Table, renderMath: RenderMath) {
  const wrapper = document.createElement('div');
  wrapper.className = 'table-scroll';
  const table = document.createElement('table');
  const head = table.createTHead();
  const body = table.createTBody();
  const columns = block.children[0]?.children.length ?? 0;
  for (const [index, row] of block.children.entries()) {
    const tr = (index === 0 ? head : body).insertRow();
    for (let column = 0; column < columns; column++) {
      const cell = document.createElement(index === 0 ? 'th' : 'td');
      cell.style.textAlign = block.align?.[column] ?? 'left';
      appendInline(cell, row.children[column]?.children ?? [], renderMath);
      tr.append(cell);
    }
  }
  wrapper.append(table);
  return wrapper;
}
