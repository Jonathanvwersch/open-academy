import { readFile } from 'node:fs/promises';
import { repositoryPath } from '../../paths.js';
import { buildGuidance } from '../study-start.js';

export const courseAuthoringGuideUri = 'academy://guides/build-a-course';

export async function readCourseAuthoringGuide() {
  try {
    const parts = await Promise.all(
      ['first-course.md', 'CONTENT_FORMAT.md'].map((file) =>
        readFile(repositoryPath('docs', file), 'utf8'),
      ),
    );
    parts.unshift(
      buildGuidance +
        ' For a series keep the offer from position 1 until the last save finishes. Follow nextStep to teach the first lesson in private. Publishing and enrollment each need separate approval.',
    );
    return parts.join('\n\n');
  } catch {
    throw new Error('The course-authoring guide is temporarily unavailable.');
  }
}
