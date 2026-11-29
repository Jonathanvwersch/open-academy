import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { check } from './check-command.js';
import { fail, resourceRoot, templateRoot } from './command-context.js';
import { writeYaml } from './pack-files.js';
import { initStarterTopic } from './starter-topics.js';

export function packSkillText(text: string): string {
  return text
    .replaceAll(
      'Run `pnpm content:check` and the content tests (`pnpm exec vitest run apps/api/tests/content/*.test.ts` or the full `pnpm test`)',
      'Run `academy check`',
    )
    .replaceAll(
      'Run `pnpm content:check`, `pnpm exec vitest run apps/api/tests/content/` and `pnpm check`',
      'Run `academy check`',
    )
    .replaceAll(
      'Every lesson in `content/lessons/` has been rewritten with this skill. `content/lessons/gradient-descent.yaml` is the reference lesson.',
      '`.agents/skills/write-lesson/reference/lesson.yaml` is the reference lesson.',
    )
    .replaceAll('pnpm academy prereqs', 'academy prereqs')
    .replaceAll('pnpm academy weights verify', 'academy weights verify')
    .replaceAll('pnpm content:check', 'academy check')
    .replaceAll('pnpm dev', 'academy dev')
    .replaceAll(
      'docs/design/lesson-standard.md',
      '.agents/skills/write-lesson/reference/lesson-standard.md',
    )
    .replaceAll('docs/CONTENT_FORMAT.md', '.agents/skills/write-lesson/reference/CONTENT_FORMAT.md')
    .replaceAll('content/', '');
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'course'
  );
}

function fileIsNonempty(directory: string): boolean {
  return (
    existsSync(directory) &&
    (!statSync(directory).isDirectory() || readdirSync(directory).length > 0)
  );
}

export async function init(directory: string, title: string) {
  if (!title.trim()) fail('Pass a non-empty --title.');
  if (fileIsNonempty(directory)) fail(`Refusing to initialize non-empty directory: ${directory}`);
  mkdirSync(directory, { recursive: true });
  const agents = readFileSync(join(templateRoot, 'AGENTS.md'), 'utf8');
  writeFileSync(join(directory, 'AGENTS.md'), agents);
  cpSync(join(templateRoot, '.agents'), join(directory, '.agents'), { recursive: true });
  const writeLessonDirectory = join(directory, '.agents/skills/write-lesson');
  const referenceDirectory = join(writeLessonDirectory, 'reference');
  mkdirSync(referenceDirectory, { recursive: true });
  for (const skill of ['write-lesson', 'write-questions', 'set-weights']) {
    const file = `.agents/skills/${skill}/SKILL.md`;
    const destination = join(directory, file);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, packSkillText(readFileSync(join(resourceRoot, file), 'utf8')));
  }
  for (const [source, target] of [
    ['content/lessons/gradient-descent.yaml', 'lesson.yaml'],
    ['content/exercises/gradient-descent.yaml', 'exercises.yaml'],
  ]) {
    copyFileSync(join(resourceRoot, source), join(referenceDirectory, target));
  }
  for (const [source, target] of [
    ['docs/CONTENT_FORMAT.md', 'CONTENT_FORMAT.md'],
    ['docs/design/lesson-standard.md', 'lesson-standard.md'],
  ]) {
    writeFileSync(
      join(referenceDirectory, target),
      packSkillText(readFileSync(join(resourceRoot, source), 'utf8')),
    );
  }
  const courseId = `${slug(title)}-basics`;
  const topicId = `${slug(title)}-first-topic`;
  writeYaml(join(directory, 'curriculum.yaml'), {
    schedule: { mon: 45, tue: 45, wed: 45, thu: 45, fri: 45, sat: 120, sun: 60 },
    subjects: [{ id: slug(title), title }],
    domains: [{ id: 'main', title, description: `Topics in ${title}.` }],
    courses: [courseId],
    default_course: courseId,
    subject: { title },
    goals: [],
  });
  writeYaml(join(directory, 'courses', `${courseId}.yaml`), {
    id: courseId,
    title: `${title} basics`,
    description: `A first path through ${title}.`,
    subject: slug(title),
    units: [{ title: 'Basics', concepts: [topicId] }],
  });
  writeYaml(join(directory, 'concepts', 'main.yaml'), {
    domain: 'main',
    concepts: [initStarterTopic(topicId, title)],
  });
  copyFileSync(join(templateRoot, 'notation.yaml'), join(directory, 'notation.yaml'));
  writeYaml(join(directory, 'sources', 'index.yaml'), { sources: [] });
  writeFileSync(join(directory, 'sources', '.gitignore'), '*\n!index.yaml\n!.gitignore\n');
  writeFileSync(
    join(directory, 'README.md'),
    `This folder is a course pack for ${title}.\nRun \`academy dev\` from the Open Academy source checkout to launch this pack.\nRun \`academy check\` to validate the pack.\nInstall the CLI once with \`npm i -D @open-academy/engine\` in this folder, then run \`npx academy check\`.\nUse a separate database per pack, or give every topic an ID that's unique across your packs.\n`,
  );
  if ((await check(directory)) !== 0) fail('Generated course pack did not pass academy check.');
}
