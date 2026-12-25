import type {
  ListToolsRequest,
  ListToolsResult,
  McpServer,
  ServerContext,
} from '@modelcontextprotocol/server';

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

const signedInOnly = new Set(['extend_course', 'publish_course', 'submit_course_to_catalog']);

export function filterStudyDiscovery(server: McpServer, signedIn: boolean) {
  const visible = (name: string) => !hidden.has(name) && (signedIn || !signedInOnly.has(name));

  // Defer tool capabilities until after construction to avoid eager handler installation.
  server.server.registerCapabilities({ tools: { listChanged: false } });
  // The SDK installs its list handler on first tool registration and has no public getter.
  // Capture it during setup so the SDK still owns every descriptor and schema conversion.
  const setHandler = server.server.setRequestHandler;
  type ListHandler = (
    request: ListToolsRequest,
    context: ServerContext,
  ) => ListToolsResult | Promise<ListToolsResult>;
  let list: ListHandler | undefined;
  server.server.setRequestHandler = new Proxy(setHandler, {
    apply(target, receiver, args) {
      if (args[0] === 'tools/list') list = args[1];
      return Reflect.apply(target, receiver, args);
    },
  });

  return {
    visible,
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
