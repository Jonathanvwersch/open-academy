import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ConnectButton, LandingFooter, LandingHeader } from './landing-chrome.js';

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

it('keeps GitHub out of the landing header', () => {
  const markup = renderToStaticMarkup(createElement(LandingHeader));
  expect(markup).not.toMatch(/github/i);
});

describe('landing footer', () => {
  it('links directly to the repository with a plain GitHub label', () => {
    const markup = renderToStaticMarkup(createElement(LandingFooter));
    expect(markup).toContain(
      'href="https://github.com/Jonathanvwersch/open-academy" rel="noreferrer" target="_blank">GitHub</a>',
    );
  });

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
