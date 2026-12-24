import katex from 'katex';

export function copy(value: string) {
  return value.replaceAll('—', ' – ').replaceAll(':', '∶');
}

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag);
  node.textContent = copy(text);
  return node;
}

export function rich<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
  const node = element(tag);
  for (const part of text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g)) {
    if (!part.startsWith('$') || !part.endsWith('$') || part.length < 3) {
      node.append(copy(part));
      continue;
    }
    const displayMode = part.startsWith('$$');
    const width = displayMode ? 2 : 1;
    const span = element('span');
    try {
      // Native MathML needs neither a stylesheet nor downloaded fonts.
      katex.render(part.slice(width, -width), span, {
        displayMode,
        output: 'mathml',
        trust: false,
        maxSize: 10,
      });
      const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const child = walker.currentNode;
        child.textContent = copy(child.textContent ?? '');
      }
      node.append(span);
    } catch {
      node.append(copy(part));
    }
  }
  return node;
}
