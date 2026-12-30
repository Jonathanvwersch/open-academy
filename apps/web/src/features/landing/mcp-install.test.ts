import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ConnectionSetup } from './docs-pages.js';
import {
  cursorInstallUrl,
  hostedStudyUrl,
  tutorSkillPath,
  vscodeInstallUrl,
} from './mcp-install.js';
import { publicSitemapPaths, siteDescription, siteOrigin } from './site-meta.js';

const namedHtmlEntities: Record<string, string> = {
  amp: '&',
  apos: "'",
  colon: ':',
  gt: '>',
  lt: '<',
  mdash: '—',
  nbsp: ' ',
  ndash: '–',
  quot: '"',
};

function decodeHtmlEntities(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => {
    if (!body.startsWith('#')) return namedHtmlEntities[body.toLowerCase()] ?? entity;
    const codePoint =
      body[1] === 'x' || body[1] === 'X'
        ? Number.parseInt(body.slice(2), 16)
        : Number.parseInt(body.slice(1), 10);
    return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
      ? String.fromCodePoint(codePoint)
      : entity;
  });
}

describe('one-click MCP install links', () => {
  it('offers the Claude directory only for the hosted study server', () => {
    function renderClaude(origin: string) {
      vi.stubGlobal('window', { location: { origin } });
      try {
        return renderToStaticMarkup(createElement(ConnectionSetup, { initialApp: 'Claude' }));
      } finally {
        vi.unstubAllGlobals();
      }
    }

    const hosted = renderClaude('https://app.openacademy.dev');
    expect(hosted).toContain('href="https://claude.ai/directory/connectors/open-academy"');
    expect(hosted).toContain('Add to Claude</a>');
    expect(hosted).toContain('Prefer manual setup? Open Settings → Connectors');
    expect(hosted).toContain('Copy connection link</button>');

    const manual = renderClaude('https://academy.example.org');
    expect(manual).not.toContain('Add to Claude');
    expect(manual).not.toContain('Prefer manual setup?');
    expect(manual).toContain('Open Settings → Connectors → Add custom connector.');
    expect(manual).toContain('Name it Open Academy and paste the connection link.');
    expect(manual).toContain('Copy connection link</button>');
  });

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
    const readme = readFileSync(new URL('../../../../../README.md', import.meta.url), 'utf8');
    expect(readme).toContain(cursorInstallUrl(hostedStudyUrl));
    expect(readme).toContain(
      '[![Jonathanvwersch/open-academy MCP server](https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy)',
    );
    const landing = readFileSync(new URL('./open-academy-page.tsx', import.meta.url), 'utf8');
    expect(landing).not.toContain('Add to Cursor');
    expect(readme).toContain(
      '[![Official MCP Registry](https://img.shields.io/badge/Official-MCP%20Registry-000000?style=flat)](https://registry.modelcontextprotocol.io/?q=io.github.Jonathanvwersch/open-academy)',
    );
  });
});

describe('public discovery files', () => {
  const root = new URL('../../../../../', import.meta.url);

  it('publishes the site description, sitemap, robots file and llms guide', () => {
    const html = readFileSync(new URL('apps/web/index.html', root), 'utf8');
    const sitemap = readFileSync(new URL('apps/web/public/sitemap.xml', root), 'utf8');
    const robots = readFileSync(new URL('apps/web/public/robots.txt', root), 'utf8');
    const guide = readFileSync(new URL('apps/web/public/llms.txt', root), 'utf8');
    expect(html.split(siteDescription).length - 1).toBe(4);
    expect(html).toContain('SoftwareApplication');
    expect(html).toContain(`${siteOrigin}/og.png`);
    expect(robots).toContain(`${siteOrigin}/sitemap.xml`);
    expect(guide).toContain(hostedStudyUrl);
    expect(guide).toContain('/docs/first-course.md');
    expect(guide).toContain(tutorSkillPath);
    expect(guide).toContain('academy://guides/build-a-course');
    expect(guide).toContain('read_course_authoring_guide');
    expect(guide).toContain('delete_draft');
    const firstCourse = readFileSync(new URL('docs/first-course.md', root), 'utf8');
    expect(firstCourse).toContain('academy://guides/build-a-course');
    expect(firstCourse).toContain('read_course_authoring_guide');
    expect(firstCourse).toContain('delete_draft');
    expect(firstCourse).toContain('MCP course pack YAML reference');
    expect(firstCourse).toContain('terms: []');
    expect(firstCourse).toContain('knowledge_points');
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
    const privacy = readFileSync(new URL('apps/web/public/connector/privacy.html', root), 'utf8');
    expect(privacy).toContain('<h1>Privacy</h1>');
    expect(privacy).toContain('Open Academy stores your answers, quiz results, review dates');
    expect(privacy).toContain('while your account remains active, or until deletion is requested');
    expect(privacy).toContain('hosted Open Academy service at openacademy.dev');
    expect(privacy).toContain('mailto:team@openacademy.dev');
    expect(privacy).toContain('team@openacademy.dev');
    expect(privacy).toContain('contact the operator of the Open Academy site where you study');
    expect(privacy).not.toContain('jonathan@phases.ai');
    expect(privacy).not.toContain('http-equiv="refresh"');
    const privacyVisible = decodeHtmlEntities(privacy.replace(/<[^>]+>/g, ' '));
    expect(privacyVisible).not.toMatch(/[:—]/);
    expect(decodeHtmlEntities('Encoded&colon; text &mdash; &#58; &#x2014; &#8212;')).toMatch(
      /[:—]/,
    );
    const privacyHtml = readFileSync(new URL('apps/web/public/privacy.html', root), 'utf8');
    expect(privacyHtml).toContain('/connector/privacy.html');
    expect(privacyHtml).not.toContain('/privacy-policy');
  });

  it('keeps connect setup to the app picker without extra prompt or skill cards', () => {
    const markup = renderToStaticMarkup(createElement(ConnectionSetup, { spaced: false }));
    expect(markup).toContain('Set up in Cursor');
    expect(markup).toContain('Set up in Instinct');
    expect(markup).toContain('Set up in Gemini');
    expect(markup).toContain('Set up in Codex');
    expect(markup).not.toContain('Set up in VS Code');
    expect(markup).not.toContain('Codex CLI');
    expect(markup).not.toContain('Try one of these once you are connected');
    expect(markup).not.toContain('Drop in the tutor skill');
    expect(markup).not.toContain('Copy prompt');
    expect(markup).not.toContain('Add to Cursor');
    expect(markup).not.toContain('Install in VS Code');
    const labels = [...markup.matchAll(/aria-label="([^"]+)"/g)].map((match) => match[1]);
    expect(labels).toEqual([
      'Set up in ChatGPT',
      'Set up in Claude',
      'Set up in Grok Bot',
      'Set up in Instinct',
      'Set up in Gemini',
      'Set up in Cursor',
      'Set up in Claude Code',
      'Set up in Codex',
      'Another app',
    ]);
    const visible = markup
      .replace(/<[^>]+>/g, ' ')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/&[a-z]+;/g, ' ');
    expect(visible).not.toMatch(/[:—–]/);
  });
});

describe('tutor skill', () => {
  const root = new URL('../../../../../', import.meta.url);

  it('ships a drop-in SKILL.md that persists progress through Open Academy', () => {
    const skill = readFileSync(new URL('skills/tutor/SKILL.md', root), 'utf8');
    expect(skill.split('\n').length).toBeLessThan(500);
    expect(skill).toContain('name: tutor');
    for (const phrase of [
      'teach me',
      'quiz me',
      'drill me',
      'help me master',
      'study my notes',
      'resume from',
      'what is X',
      'save state',
      'get_study_progress',
      'save_skill_diagnostic',
      'update_skill_evidence',
      'read_skill_map',
      'save_private_lesson',
    ]) {
      expect(skill).toContain(phrase);
    }
  });
});
