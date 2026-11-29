import { runSimulateCli } from '../simulator/cli.js';
import { directMemoryDriver } from '../simulator/memory-driver.js';
import { packPath, parseSimulateOptions, showHelp } from './command-context.js';

export function simulate(args: string[]) {
  if (args.includes('--help') || args.includes('-h')) return showHelp('simulate');
  const parsed = parseSimulateOptions(args);
  return runSimulateCli(args, {
    contentDir: packPath(parsed.positionals, parsed.values.pack),
    drivers: { direct: directMemoryDriver },
  });
}
