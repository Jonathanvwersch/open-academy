import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { checkAuthoredAnswers } from '../course/check-authored-answers.js';
import { ContentValidationError } from '../course/load.js';
import { loadContentReport, requirePack } from './command-context.js';
import { walkYaml } from './pack-files.js';

export async function check(directory: string): Promise<number> {
  try {
    requirePack(directory);
    const { content, warnings } = await loadContentReport(directory);
    const { failures: issues } = await checkAuthoredAnswers(content);
    function scan(value: unknown, file: string, path: string) {
      if (typeof value === 'string' && /\bTODO\b/i.test(value)) {
        issues.push(`${file}: TODO field at ${path}`);
      } else if (Array.isArray(value)) {
        for (const [index, item] of value.entries()) scan(item, file, `${path}[${index}]`);
      } else if (value && typeof value === 'object') {
        for (const [key, item] of Object.entries(value)) scan(item, file, `${path}.${key}`);
      }
    }
    for (const entry of ['curriculum.yaml', 'courses', 'concepts', 'lessons', 'exercises']) {
      const target = join(directory, entry);
      const files = existsSync(target)
        ? statSync(target).isDirectory()
          ? walkYaml(target)
          : [target]
        : [];
      for (const file of files) {
        try {
          scan(parse(readFileSync(file, 'utf8')), file.slice(directory.length + 1), '');
        } catch {
          // The content loader reports YAML syntax errors.
        }
      }
    }
    for (const issue of issues) console.error(issue);
    console.log(
      `${content.concepts.length} topics, ${content.lessons.length} lessons, ${content.exercises.length} questions, ${content.courses.length} courses`,
    );
    for (const warning of warnings) {
      console.log(`warning: ${warning.file} [${warning.id}] ${warning.message}`);
    }
    console.log(`${warnings.length} warning${warnings.length === 1 ? '' : 's'}`);
    return issues.length ? 1 : 0;
  } catch (error) {
    if (error instanceof ContentValidationError) {
      for (const issue of error.issues) console.error(`${issue.file}: ${issue.message}`);
    } else {
      console.error(error instanceof Error ? error.message : String(error));
    }
    console.log('0 topics, 0 lessons, 0 questions, 0 courses');
    return 1;
  }
}
