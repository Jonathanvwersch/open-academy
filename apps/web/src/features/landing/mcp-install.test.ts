import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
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
    for (const path of publicSitemapPaths) {
      expect(sitemap).toContain(`${siteOrigin}${path === '/' ? '/' : path}`);
    }
  });
});
