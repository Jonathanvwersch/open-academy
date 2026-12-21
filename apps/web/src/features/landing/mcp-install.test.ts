import { readFileSync } from 'node:fs';
import { starterPrompts } from '@academy/shared/starter-prompts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ConnectionSetup } from './docs-pages.js';
import {
  cursorInstallUrl,
  hostedStudyUrl,
  tutorSkillInstallCommand,
  tutorSkillPath,
  tutorSkillUrl,
  vscodeInstallUrl,
} from './mcp-install.js';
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
    const readme = readFileSync(new URL('../../../../../README.md', import.meta.url), 'utf8');
    expect(readme).toContain(cursorInstallUrl(hostedStudyUrl));
    expect(readme).toContain(
      '[![Jonathanvwersch/open-academy MCP server](https://glama.ai/mcp/servers/Jonathanvwersch/open-academy/badges/score.svg)](https://glama.ai/mcp/servers/Jonathanvwersch/open-academy)',
    );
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
    expect(html).toContain(siteDescription);
    expect(html).toContain('SoftwareApplication');
    expect(html).toContain(`${siteOrigin}/og.png`);
    expect(robots).toContain(`${siteOrigin}/sitemap.xml`);
    expect(guide).toContain(hostedStudyUrl);
    expect(guide).toContain('/docs/first-course.md');
    expect(guide).toContain(tutorSkillPath);
    expect(guide).toContain('academy://guides/build-a-course');
    expect(guide).toContain('course_authoring_guide');
    expect(guide).toContain('delete_draft');
    const firstCourse = readFileSync(new URL('docs/first-course.md', root), 'utf8');
    expect(firstCourse).toContain('academy://guides/build-a-course');
    expect(firstCourse).toContain('course_authoring_guide');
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
    expect(privacy).not.toContain('http-equiv="refresh"');
    const privacyHtml = readFileSync(new URL('apps/web/public/privacy.html', root), 'utf8');
    expect(privacyHtml).toContain('/connector/privacy.html');
    expect(privacyHtml).not.toContain('/privacy-policy');
  });

  it('renders copyable starter prompts on #connect by default before choosing an app', () => {
    const markup = renderToStaticMarkup(createElement(ConnectionSetup, { spaced: false }));
    for (const prompt of starterPrompts) {
      expect(markup).toContain(prompt);
    }
    expect(markup.match(/Copy prompt/g)).toHaveLength(starterPrompts.length);
  });

  it('offers Claude Code and Cursor tutor skill install commands on connect', () => {
    const markup = renderToStaticMarkup(createElement(ConnectionSetup, { spaced: false }));
    const skillUrl = tutorSkillUrl(siteOrigin);
    const claude = tutorSkillInstallCommand('~/.claude/skills', skillUrl);
    const cursor = tutorSkillInstallCommand('~/.cursor/skills', skillUrl);
    expect(markup).toContain('Drop in the tutor skill');
    expect(markup).toContain('socratic-tutor save state');
    expect(markup).toContain(claude.replaceAll('&', '&amp;'));
    expect(markup).toContain(cursor.replaceAll('&', '&amp;'));
    expect(markup).toContain(`href="${tutorSkillPath}"`);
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
      'study_progress',
      'save_skill_diagnostic',
      'update_skill_evidence',
      'read_skill_map',
      'save_private_lesson',
    ]) {
      expect(skill).toContain(phrase);
    }
  });
});
