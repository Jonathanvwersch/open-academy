import { ContentValidationError, parseCourses } from '@open-academy/engine/node';

const incomplete = 'Include a course, authored lesson and practice questions.';

export function courseDraftIssues(files: Record<string, string>) {
  try {
    const index = parseCourses(files);
    if (!index.courses.length || !index.lessonsByConcept.size || !index.exercisesById.size) {
      return [incomplete];
    }
    return [];
  } catch (error) {
    if (error instanceof ContentValidationError) {
      return error.issues
        .slice(0, 12)
        .map((issue) => `${issue.file} [${issue.id}] ${issue.message}`);
    }
    return ['The course draft could not be checked.'];
  }
}
