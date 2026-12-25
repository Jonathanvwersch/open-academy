import { env } from '../../src/config.js';

// Vitest runs the returned cleanup even when a test fails.
export function pinFilteredDiscovery() {
  const previous = env.ACADEMY_MCP_FILTERED_DISCOVERY;
  env.ACADEMY_MCP_FILTERED_DISCOVERY = true;
  return () => {
    env.ACADEMY_MCP_FILTERED_DISCOVERY = previous;
  };
}
