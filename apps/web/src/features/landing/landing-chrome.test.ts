import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ConnectButton, LandingFooter } from './landing-chrome.js';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    className,
    hash,
    to,
  }: {
    children?: ReactNode;
    className?: string;
    hash?: string;
    to: string;
  }) => createElement('a', { className, href: hash ? `${to}#${hash}` : to }, children),
}));

it('links both sizes of the primary action to the homepage connection section', () => {
  for (const hero of [true, false]) {
    const markup = renderToStaticMarkup(createElement(ConnectButton, { hero }));
    expect(markup).toContain('href="/#connect">Connect your AI</a>');
  }
});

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
