import { readFileSync } from 'node:fs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from 'vitest';
import { createPublicLessonsMcp } from '../../src/features/public-lessons/mcp.js';
import type { StudyAccess } from '../../src/features/public-lessons/study-activity.js';

const uri = 'ui://open-academy/progress.html';
const quiz = 'ui://open-academy/quiz.html';
const review = 'ui://open-academy/review.html';
const mimeType = 'text/html;profile=mcp-app';

test('only the activity, answer, quiz and progress tools advertise their self-contained widgets', async () => {
  const securitySchemes = [{ type: 'oauth2', scopes: ['study'] }];
  const server = createPublicLessonsMcp(
    async () => {
      throw new Error('Unexpected content read');
    },
    {
      study: {} as StudyAccess,
    },
  );
  const client = new Client({ name: 'widget-test', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp/study'), {
    fetch: (input, init) => server.fetch(new Request(input, init)),
  });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    const status = tools.find(({ name }) => name === 'get_review_status');
    expect(status?._meta).toEqual({ securitySchemes, ui: { visibility: ['model', 'app'] } });
    expect(status?.annotations?.readOnlyHint).toBe(true);
    const bound = tools.filter(
      ({ _meta }) =>
        _meta?.['ui/resourceUri'] ||
        (_meta?.ui && typeof _meta.ui === 'object' && 'resourceUri' in _meta.ui),
    );
    expect(bound.map(({ name }) => name).sort()).toEqual([
      'get_next_activity',
      'get_study_progress',
      'start_quiz',
      'submit_answer',
    ]);
    for (const [name, resourceUri] of [
      ['get_next_activity', review],
      ['submit_answer', review],
      ['start_quiz', quiz],
      ['get_study_progress', uri],
    ]) {
      expect(bound.find((tool) => tool.name === name)?._meta).toMatchObject({
        securitySchemes,
        ui: { resourceUri },
        'ui/resourceUri': resourceUri,
      });
    }
    const { resources } = await client.listResources();
    const widgets = resources.filter((resource) => resource.uri.startsWith('ui://'));
    expect(widgets.map(({ uri }) => uri).sort()).toEqual([uri, quiz, review]);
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
