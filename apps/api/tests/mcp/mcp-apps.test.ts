import { readFileSync } from 'node:fs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from 'vitest';
import { withAppUi } from '../../src/features/mcp-apps/resources.js';
import { createPublicLessonsMcp } from '../../src/features/public-lessons/mcp.js';
import type { StudyAccess } from '../../src/features/public-lessons/study-activity.js';

const uri = 'ui://open-academy/smoke.html';
const quiz = 'ui://open-academy/quiz.html';
const review = 'ui://open-academy/review.html';
const mimeType = 'text/html;profile=mcp-app';

test('only next_activity, the quiz starter and test tool advertise their self-contained widgets', async () => {
  const securitySchemes = [{ type: 'oauth2', scopes: ['study'] }];
  const server = createPublicLessonsMcp(
    async () => {
      throw new Error('Unexpected content read');
    },
    {
      study: {} as StudyAccess,
      extend(mcp) {
        mcp.registerTool(
          'test_widget',
          {
            _meta: withAppUi({ securitySchemes }, uri),
          },
          async () => ({ content: [] }),
        );
      },
    },
  );
  const client = new Client({ name: 'widget-test', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp/study'), {
    fetch: (input, init) => server.fetch(new Request(input, init)),
  });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    const bound = tools.filter(({ _meta }) => _meta?.['ui/resourceUri'] || _meta?.ui);
    expect(bound.map(({ name }) => name).sort()).toEqual([
      'next_activity',
      'start_lesson_quiz',
      'test_widget',
    ]);
    for (const [name, resourceUri] of [
      ['next_activity', review],
      ['start_lesson_quiz', quiz],
      ['test_widget', uri],
    ]) {
      expect(bound.find((tool) => tool.name === name)?._meta).toMatchObject({
        securitySchemes,
        ui: { resourceUri },
        'ui/resourceUri': resourceUri,
      });
    }
    const { resources } = await client.listResources();
    const widgets = resources.filter((resource) => resource.uri.startsWith('ui://'));
    expect(widgets).toContainEqual(expect.objectContaining({ uri, mimeType }));
    expect(widgets).toContainEqual(expect.objectContaining({ uri: quiz, mimeType }));
    expect(widgets).toContainEqual(expect.objectContaining({ uri: review, mimeType }));
    for (const widget of widgets) {
      const { contents } = await client.readResource({ uri: widget.uri });
      const html = readFileSync(
        new URL(
          `../../src/features/mcp-apps/generated/${new URL(widget.uri).pathname.slice(1)}`,
          import.meta.url,
        ),
        'utf8',
      );
      expect(contents).toMatchObject([
        {
          uri: widget.uri,
          mimeType,
          text: html,
          _meta: {
            ui: {
              csp: {
                connectDomains: [],
                resourceDomains: [],
                frameDomains: [],
                baseUriDomains: [],
              },
            },
          },
        },
      ]);
    }
  } finally {
    await client.close();
  }
});
