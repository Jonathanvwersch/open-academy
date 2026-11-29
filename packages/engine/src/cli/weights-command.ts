import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import {
  invocationDirectory,
  loadPack,
  packPath,
  parseOptions,
  showHelp,
} from './command-context.js';
import { verifyWeights } from './weights.js';

export async function runWeights(args: string[]) {
  const name = 'weights verify';
  if (args[0] === 'verify') {
    const parsed = parseOptions(args.slice(1));
    if (parsed.values.help) return showHelp(name);
    const [file] = parsed.positionals;
    if (file && parsed.positionals.length === 1) {
      const content = await loadPack(packPath([], parsed.values.pack));
      const uses: unknown = parse(readFileSync(resolve(invocationDirectory(), file), 'utf8'));
      const count = verifyWeights(content, uses);
      console.log(`Verified ${count} encompassing weight${count === 1 ? '' : 's'}.`);
      return;
    }
  } else if (args[0] === '--help' || args[0] === '-h') {
    return showHelp(name);
  }
  showHelp(name);
  process.exitCode = 1;
}
