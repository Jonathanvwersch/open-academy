// Run from the repository root with node --import tsx. Pass a topic ID and optional seed.
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { ExerciseSchema, instantiateExercise } from '@open-academy/engine';
import { serializeExercise } from '../../packages/engine/src/course/serialize.ts';

const [topic, rawSeed = '1'] = process.argv.slice(2);
if (!topic || !/^[a-z0-9-]+$/.test(topic)) throw Error('Supply a topic ID.');
const seed = Number(rawSeed);
if (!Number.isSafeInteger(seed)) throw Error('Supply an integer seed.');
const lesson = parse(readFileSync('content/lessons/' + topic + '.yaml', 'utf8'));
for (const file of readdirSync('content/exercises').sort()) {
  if (!file.endsWith('.yaml')) continue;
  const bank = parse(readFileSync('content/exercises/' + file, 'utf8'));
  if (bank.concept !== topic) continue;
  for (const authored of bank.exercises) {
    const {exercise} = instantiateExercise(ExerciseSchema.parse(authored), seed);
    const visible = serializeExercise({...exercise, concept: topic}, 'blind-review');
    const packet = {id: exercise.id, prompt: visible.prompt};
    for (const key of ['code', 'options', 'fix_options']) {
      if (key in visible) packet[key] = visible[key];
    }
    if (exercise.lesson_only) {
      const step = lesson.knowledge_points.find(step => step.problems.includes(exercise.id));
      if (step) {
        packet.lesson = {title: step.title, explain: step.explain, worked: step.worked};
      } else if (lesson.final === exercise.id) {
        packet.lesson = lesson.knowledge_points.map(({title, explain, worked}) => ({title, explain, worked}));
      } else {
        throw Error('Missing lesson step for ' + exercise.id);
      }
    }
    process.stdout.write(JSON.stringify(packet) + '\n');
  }
}
