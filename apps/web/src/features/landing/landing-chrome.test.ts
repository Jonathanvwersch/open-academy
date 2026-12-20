import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { LandingFooter } from './landing-chrome.js';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, className, to }: { children?: ReactNode; className?: string; to: string }) =>
    createElement('a', { className, href: to }, children),
}));

describe('landing footer', () => {
  it('links Glama with the same external attributes as GitHub', () => {
    const markup = renderToStaticMarkup(createElement(LandingFooter));
    expect(markup).toContain(
      'href="https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy"',
    );
    expect(markup).toContain('>Glama</a>');
    expect(markup).toMatch(
      /href="https:\/\/glama\.ai\/mcp\/connectors\/io\.github\.Jonathanvwersch\/open-academy"[^>]*rel="noreferrer"[^>]*target="_blank"/,
    );
  });
});
