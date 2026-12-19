import { readFileSync } from 'node:fs';
import { starterPrompts } from '@academy/shared/starter-prompts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ConnectionSetup } from './docs-pages.js';
import { cursorInstallUrl, hostedStudyUrl, vscodeInstallUrl } from './mcp-install.js';
import { publicSitemapPaths, siteDescription, siteOrigin } from './site-meta.js';

describe('one-click MCP install links', () => {
  it('builds Cursor and VS Code links for the hosted study server', () => {
    const cursor = new URL(cursorInstallUrl(hostedStudyUrl));
    const vscode = new URL(vscodeInstallUrl(hostedStudyUrl));
    expect(cursor.origin + cursor.pathname).toBe('https://cursor.com/install-mcp');
    expect(cursor.searchParams.get('name')).toBe('open-academy');
    expect(JSON.parse(atob(cursor.searchParams.get('config') ?? ''))).toEqual({
      url: hostedStudyUrl,
    });
    expect(vscode.origin + vscode.pathname).toBe('https://vscode.dev/redirect/mcp/install');
    expect(vscode.searchParams.get('name')).toBe('open-academy');
    expect(JSON.parse(vscode.searchParams.get('config') ?? '')).toEqual({
      type: 'http',
      url: hostedStudyUrl,
    });
  });
});

describe('public discovery files', () => {
  const root = new URL('../../../../../', import.meta.url);

  it('publishes the site description, sitemap, robots file and llms guide', () => {
    const html = readFileSync(new URL('apps/web/index.html', root), 'utf8');
    const sitemap = readFileSync(new URL('apps/web/public/sitemap.xml', root), 'utf8');
    const robots = readFileSync(new URL('apps/web/public/robots.txt', root), 'utf8');
    const guide = readFileSync(new URL('apps/web/public/llms.txt', root), 'utf8');
    expect(html).toContain(siteDescription);
    expect(html).toContain('SoftwareApplication');
    expect(html).toContain(`${siteOrigin}/og.png`);
    expect(robots).toContain(`${siteOrigin}/sitemap.xml`);
    expect(guide).toContain(hostedStudyUrl);
    expect(guide).toContain('/docs/first-course.md');
    expect(guide).toContain('academy://guides/build-a-course');
    expect(guide).toContain('course_authoring_guide');
    expect(guide).toContain('delete_draft');
    const firstCourse = readFileSync(new URL('docs/first-course.md', root), 'utf8');
    expect(firstCourse).toContain('academy://guides/build-a-course');
    expect(firstCourse).toContain('course_authoring_guide');
    expect(firstCourse).toContain('delete_draft');
    const proseOnly = firstCourse
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`[^`]*`/g, '')
      .replace(/https?:\/\/\S+/g, '');
    expect(proseOnly).not.toMatch(/[:—]/);
    const llmsProse = guide.replace(/`[^`]*`/g, '').replace(/https?:\/\/\S+/g, '');
    expect(llmsProse).not.toMatch(/[:—]/);
    for (const path of publicSitemapPaths) {
      expect(sitemap).toContain(`${siteOrigin}${path === '/' ? '/' : path}`);
    }
  });

  it('renders copyable starter prompts on #connect by default before choosing an app', () => {
    const markup = renderToStaticMarkup(createElement(ConnectionSetup, { spaced: false }));
    for (const prompt of starterPrompts) {
      expect(markup).toContain(prompt);
    }
    expect(markup.match(/Copy prompt/g)).toHaveLength(starterPrompts.length);
  });
});
