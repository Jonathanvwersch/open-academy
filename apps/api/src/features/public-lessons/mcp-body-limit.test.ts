import { expect, test } from 'vitest';
import { createPublicLessonsMcp } from './mcp.js';
import {
  mcpRequestTooLargeMessage,
  publicMcpRequestBodyLimit,
  studyMcpRequestBodyLimit,
} from './mcp-body-limit.js';
import type { StudyAccess } from './study-activity.js';

const unusedLoad = async () => {
  throw new Error('unused');
};

function mcpPost(path: string, bytes: number) {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'list_courses',
      arguments: { padding: 'x'.repeat(bytes) },
    },
  });
  return {
    body,
    request: new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body,
    }),
  };
}

test('study MCP accepts a request larger than 64 KB and public MCP still rejects it', async () => {
  expect(mcpRequestTooLargeMessage(true)).not.toMatch(/[:—–]/);
  expect(mcpRequestTooLargeMessage(false)).not.toMatch(/[:—–]/);
  expect(studyMcpRequestBodyLimit).toBeGreaterThan(publicMcpRequestBodyLimit);

  const oversized = publicMcpRequestBodyLimit + 8_000;
  const study = createPublicLessonsMcp(unusedLoad, { study: {} as StudyAccess });
  const publicServer = createPublicLessonsMcp(unusedLoad);
  const studyCall = mcpPost('/api/mcp/study', oversized);
  const publicCall = mcpPost('/api/mcp', oversized);
  expect(Buffer.byteLength(studyCall.body)).toBeGreaterThan(publicMcpRequestBodyLimit);
  expect(Buffer.byteLength(studyCall.body)).toBeLessThan(studyMcpRequestBodyLimit);

  const studyResponse = await study.fetch(studyCall.request);
  expect(studyResponse.status).not.toBe(413);

  const publicResponse = await publicServer.fetch(publicCall.request);
  expect(publicResponse.status).toBe(413);
  const publicPayload = (await publicResponse.json()) as { error: { message: string } };
  expect(publicPayload.error.message).toBe(mcpRequestTooLargeMessage(false));
  expect(publicPayload.error.message).not.toMatch(/[:—–]/);
});

test('an oversized study MCP request tells the caller how to recover', async () => {
  const study = createPublicLessonsMcp(unusedLoad, { study: {} as StudyAccess });
  const call = mcpPost('/api/mcp/study', studyMcpRequestBodyLimit + 8_000);
  expect(Buffer.byteLength(call.body)).toBeGreaterThan(studyMcpRequestBodyLimit);
  const response = await study.fetch(call.request);
  expect(response.status).toBe(413);
  const payload = (await response.json()) as { error: { message: string } };
  expect(payload.error.message).toBe(mcpRequestTooLargeMessage(true));
  expect(payload.error.message).toContain('save fewer files');
  expect(payload.error.message).not.toMatch(/[:—–]/);
});
