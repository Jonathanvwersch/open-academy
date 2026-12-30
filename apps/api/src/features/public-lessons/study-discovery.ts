import type {
  CallToolRequest,
  CallToolResult,
  ListToolsRequest,
  ListToolsResult,
  McpServer,
  ServerContext,
} from '@modelcontextprotocol/server';
import { z } from 'zod';
import { inputGuidance } from './input-guidance.js';

export const legacyNames = new Map([
  ['read_course_authoring_guide', 'course_authoring_guide'],
  ['get_course_extension_context', 'course_extension_context'],
  ['get_course_progress', 'course_progress'],
  ['get_current_lesson', 'current_lesson'],
  ['get_next_activity', 'next_activity'],
  ['get_placement_question', 'placement_question'],
  ['get_published_course_outline', 'published_course_outline'],
  ['get_study_progress', 'study_progress'],
  ['read_tutoring_memory', 'tutoring_memory'],
]);
const aliases = new Set([
  ...legacyNames.values(),
  'start_lesson_quiz',
  'finish_lesson_quiz',
  'review_lesson_quiz',
  'start_timed_quiz',
  'timed_quiz_status',
  'finish_timed_quiz',
  'review_timed_quiz',
  'retake_timed_quiz',
]);

const hidden = new Set([
  'read_paper',
  'read_paper_page',
  'save_paper_notes',
  'submit_paper_summary',
  'read_project',
  'submit_project',
  'set_quiz_time',
  'course_readiness',
  'placement_unknown',
]);

const signedInOnly = new Set([
  'export_deck_anki',
  'extend_course',
  'publish_course',
  'submit_course_to_catalog',
]);

export function filterStudyDiscovery(
  server: McpServer,
  signedIn: boolean,
  filtered: boolean,
  study: boolean,
  names: string[],
) {
  const visible = (name: string) =>
    !aliases.has(name) &&
    (!filtered || (!hidden.has(name) && (signedIn || !signedInOnly.has(name))));

  const schemas = new Map<string, z.ZodObject>();
  // Defer tool capabilities until after construction to avoid eager handler installation.
  server.server.registerCapabilities({ tools: { listChanged: false } });
  // The SDK installs its list handler on first tool registration and has no public getter.
  // Capture it during setup so the SDK still owns every descriptor and schema conversion.
  const setHandler = server.server.setRequestHandler;
  type ListHandler = (
    request: ListToolsRequest,
    context: ServerContext,
  ) => ListToolsResult | Promise<ListToolsResult>;
  type CallHandler = (request: CallToolRequest, context: ServerContext) => Promise<CallToolResult>;
  let list: ListHandler | undefined;
  server.server.setRequestHandler = new Proxy(setHandler, {
    apply(target, receiver, args) {
      if (args[0] === 'tools/list') list = args[1];
      if (args[0] === 'tools/call') {
        // Format SDK validation prose before transport encoding. Leave JSON and tool data intact.
        const call: CallHandler = args[1];
        args[1] = async (request: CallToolRequest, context: ServerContext) => {
          const result = await call(request, context);
          if (result.isError) {
            for (const block of result.content) {
              if (block.type !== 'text') continue;
              const name = request.params.name;
              if (/^(Input validation error|Invalid arguments for tool)/.test(block.text)) {
                block.text = inputGuidance(
                  name,
                  schemas.get(name),
                  study,
                  block.text,
                  request.params.arguments,
                );
              } else if (block.text.startsWith('Output validation error')) {
                block.text = block.text.replace(/:(?!\/\/)\s*|—/g, '. ');
              }
            }
          }
          return result;
        };
      }
      return Reflect.apply(target, receiver, args);
    },
  });

  configureToolDiscovery(server, names, study, visible, schemas);
  return {
    install() {
      server.server.setRequestHandler = setHandler;
      const sdkList = list;
      if (!sdkList) throw new Error('Missing SDK tool list handler');
      server.server.setRequestHandler('tools/list', async (request, context) => {
        const result = await sdkList(request, context);
        return { ...result, tools: result.tools.filter(({ name }) => visible(name)) };
      });
    },
  };
}

const alwaysLoad = new Set([
  'get_started',
  'read_tutoring_memory',
  'read_skill_map',
  'save_skill_diagnostic',
  'update_skill_evidence',
  'get_study_progress',
  'get_current_lesson',
  'get_next_activity',
  'submit_answer',
]);

function configureToolDiscovery(
  server: McpServer,
  names: string[],
  study: boolean,
  visible: (name: string) => boolean,
  schemas: Map<string, z.ZodObject>,
) {
  const register = server.registerTool.bind(server);
  server.registerTool = ((...args: Parameters<McpServer['registerTool']>) => {
    const name = args[0];
    if (!names.includes(name) && visible(name)) names.push(name);
    const alias =
      study || name === 'read_course_authoring_guide' ? legacyNames.get(name) : undefined;
    const schema = args[1].inputSchema;
    if (schema instanceof z.ZodObject) {
      schemas.set(name, schema);
      if (alias) schemas.set(alias, schema);
    }
    if (alias) register(alias, args[1], args[2]);
    if (alwaysLoad.has(name) && (study || name === 'get_started')) {
      const config = args[1];
      args[1] = { ...config, _meta: { ...config._meta, 'anthropic/alwaysLoad': true } };
    }
    return register(...args);
  }) as McpServer['registerTool'];
}
