import { readFileSync } from 'node:fs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { type DefaultTreeAdapterMap, parse } from 'parse5';
import { expect, test } from 'vitest';
import { withAppUi } from '../mcp-apps/resources.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';

const uri = 'ui://open-academy/smoke.html';
const mimeType = 'text/html;profile=mcp-app';

function inspectHtml(html: string) {
  const copy: string[] = [];
  const external: string[] = [];
  function visit(node: DefaultTreeAdapterMap['node']) {
    if ('tagName' in node) {
      for (const { name, value } of node.attrs) {
        if (name === 'src' || (node.tagName === 'link' && name === 'href')) external.push(value);
        if (
          ['aria-label', 'title', 'alt', 'placeholder', 'aria-description'].includes(name) ||
          (node.tagName === 'input' && name === 'value')
        )
          copy.push(value);
      }
      if (node.tagName === 'script' || node.tagName === 'style') return;
      if ('content' in node) visit(node.content);
    }
    if ('value' in node) copy.push(node.value);
    if ('childNodes' in node) node.childNodes.forEach(visit);
  }
  visit(parse(html));
  return { copy, external };
}

test('copy inspection decodes labels and ignores code and non-display attributes', () => {
  const { copy } = inspectHtml(`<title>A:</title><style>body{color:red}</style>
    <script>const x = "—"</script><button data-url="https://example.org"
    aria-label="B&#58;" title="C&mdash;">D—</button>`);
  expect(copy.filter((text) => /[:—]/.test(text))).toEqual(['A:', 'B:', 'C—', 'D—']);
});

test('study clients can read the self-contained shell and only the test tool advertises it', async () => {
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
    expect(tools.filter(({ _meta }) => _meta?.ui || _meta?.['ui/resourceUri'])).toMatchObject([
      {
        name: 'test_widget',
        _meta: { securitySchemes, ui: { resourceUri: uri }, 'ui/resourceUri': uri },
      },
    ]);
    const { resources } = await client.listResources();
    const widgets = resources.filter((resource) => resource.uri.startsWith('ui://'));
    expect(widgets).toContainEqual(expect.objectContaining({ uri, mimeType }));
    for (const widget of widgets) {
      const { contents } = await client.readResource({ uri: widget.uri });
      const html = readFileSync(
        new URL(`../mcp-apps/generated/${new URL(widget.uri).pathname.slice(1)}`, import.meta.url),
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
      const { copy, external } = inspectHtml(html);
      expect(html).toContain('<script type="module"');
      expect(external).toEqual([]);
      expect(copy.filter((text) => /[:—]/.test(text))).toEqual([]);
    }
  } finally {
    await client.close();
  }
});
