#!/usr/bin/env node
import { check } from './check-command.js';
import { packPath, parseOptions, showHelp } from './command-context.js';
import { dev } from './dev-command.js';
import { init } from './init-command.js';
import { newCourse, newLesson, newTopic } from './new-command.js';
import { printPrerequisites } from './prereqs-command.js';
import { simulate } from './simulate-command.js';
import { addSource, listSources } from './sources-command.js';
import { runWeights } from './weights-command.js';

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') return showHelp();
  const command = args.shift();
  if (command === 'weights') return runWeights(args);
  if (command === 'simulate') return simulate(args);
  if (command === 'prereqs') {
    const parsed = parseOptions(args);
    if (parsed.values.help) return showHelp(command);
    const [topicId] = parsed.positionals;
    if (!topicId) {
      showHelp(command);
      process.exitCode = 1;
      return;
    }
    return printPrerequisites(topicId, packPath([], parsed.values.pack));
  }
  if (command === 'new' || command === 'sources') {
    const subcommand = args.shift();
    const validSubcommands = command === 'new' ? ['topic', 'lesson', 'course'] : ['add', 'list'];
    if (!subcommand || !validSubcommands.includes(subcommand)) {
      showHelp(command);
      process.exitCode = 1;
      return;
    }
    const name = `${command} ${subcommand}`;
    const parsed = parseOptions(args);
    if (parsed.values.help) return showHelp(name);
    const directory = packPath([], parsed.values.pack);
    if (command === 'new' && subcommand === 'topic') {
      const [id] = parsed.positionals;
      if (!id) return showHelp(name);
      return newTopic(id, parsed.values.title ?? '', parsed.values, directory);
    }
    if (command === 'new' && subcommand === 'lesson') {
      const [id] = parsed.positionals;
      if (!id) return showHelp(name);
      return newLesson(id, directory);
    }
    if (command === 'new' && subcommand === 'course') {
      const [id] = parsed.positionals;
      if (!id) return showHelp(name);
      return newCourse(id, parsed.values.title ?? '', directory);
    }
    if (command === 'sources' && subcommand === 'add') {
      const [file] = parsed.positionals;
      if (!file) return showHelp(name);
      return addSource(file, parsed.values.title, parsed.values.kind, directory);
    }
    if (command === 'sources' && subcommand === 'list') {
      return listSources(directory);
    }
    return showHelp(name);
  }
  if (!['init', 'check', 'dev'].includes(command ?? '')) {
    showHelp();
    process.exitCode = 1;
    return;
  }
  const parsed = parseOptions(args);
  if (parsed.values.help) return showHelp(command);
  if (command === 'init') {
    return init(packPath(parsed.positionals, parsed.values.pack), parsed.values.title ?? '');
  }
  const directory = packPath(parsed.positionals, parsed.values.pack);
  if (command === 'check') {
    process.exitCode = await check(directory);
    return;
  }
  if (command === 'dev') return dev(directory);
  showHelp();
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
