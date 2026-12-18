import { readFile } from 'node:fs/promises';
import { repositoryPath } from '../../paths.js';

export const courseAuthoringGuideUri = 'academy://guides/build-a-course';

export async function readCourseAuthoringGuide() {
  try {
    const parts = await Promise.all(
      ['first-course.md', 'CONTENT_FORMAT.md'].map((file) =>
        readFile(repositoryPath('docs', file), 'utf8'),
      ),
    );
    return parts.join('\n\n');
  } catch {
    throw new Error('The course-authoring guide is temporarily unavailable.');
  }
}
