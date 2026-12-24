import { expect, test, vi } from 'vitest';
import { element, rich, stageLabels, ui } from './widgets/exercise-copy.js';

test('widget labels and messages use punctuation-safe copy', () => {
  for (const [key, text] of Object.entries(ui)) expect(text, key).not.toMatch(/[:—]/);
  for (const [stage, text] of stageLabels) expect(text, stage).not.toMatch(/[:—]/);
});

test('renders code and prompts as verbatim text', () => {
  vi.stubGlobal('document', {
    createElement: () => ({
      textContent: '',
      append(text: string) {
        this.textContent += text;
      },
    }),
  });
  try {
    const code = 'if ready:\n    print({"time": "10:30 — UTC"})';
    const prompt = 'Read https://example.org — what does <tag> mean at 10:30?';
    expect(element('pre', code).textContent).toBe(code);
    expect(rich('h2', prompt).textContent).toBe(prompt);
  } finally {
    vi.unstubAllGlobals();
  }
});
