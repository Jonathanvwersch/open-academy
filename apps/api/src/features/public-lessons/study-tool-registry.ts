import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineLearner, EngineResult } from '@open-academy/engine';
import { onScreenOptions } from '@open-academy/engine/api';
import { z } from 'zod';
import type { StudyAccess } from './study-activity.js';
import { guidedResult } from './tutoring.js';

const output = z.object({ data: z.unknown() });
export const read = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
export const write = { ...read, readOnlyHint: false, idempotentHint: false };
export const update = { ...write, destructiveHint: true };

function toolResult(result: EngineResult, toolName: string) {
  // Store records can contain the anonymous browser credential as userId. Return learner-facing data only.
  const json = JSON.stringify(guidedResult(result, toolName), function (key, value) {
    if (key === 'userId' || key === 'learnerId') return undefined;
    if (
      (key === 'options' || key === 'fix_options') &&
      Array.isArray(value) &&
      this.id &&
      this.prompt
    )
      return onScreenOptions(value, this.id).map((option, index) => ({
        label: String.fromCharCode(65 + index),
        ...option,
      }));
    return value;
  });
  return {
    content: [{ type: 'text' as const, text: json ?? 'null' }],
    ...(result.status >= 400
      ? { isError: true }
      : { structuredContent: { data: JSON.parse(json ?? 'null') } }),
  };
}

export function studyTool(server: McpServer, access: StudyAccess) {
  return function tool<T extends z.ZodObject>(
    name: string,
    title: string,
    description: string,
    schema: T,
    annotations: typeof read,
    run: (learner: EngineLearner, args: z.output<T>) => Promise<EngineResult>,
  ) {
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: schema as z.ZodObject,
        outputSchema: output,
        annotations,
        _meta: { securitySchemes: [{ type: 'oauth2', scopes: ['study'] }] },
      },
      async (args) => {
        try {
          return toolResult(await run(access.learner(), args as z.output<T>), name);
        } catch {
          console.error('Academy study tool unavailable', name);
          return {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text: 'Academy could not load the saved study state. Reopen the current activity before submitting again.',
              },
            ],
          };
        }
      },
    );
  };
}
