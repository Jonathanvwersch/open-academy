import { ContentValidationError, parseCourses } from '@open-academy/engine/node';

const missingCourse = 'Add a course file at courses/<id>.yaml.';
const missingLessons =
  'Add authored lessons at lessons/<concept-id>.yaml and set status authored on those concepts.';
const missingQuestions = 'Add practice questions at exercises/<concept-id>.yaml.';

export function courseDraftIssues(files: Record<string, string>) {
  try {
    const index = parseCourses(files);
    const issues = [
      ...(index.courses.length ? [] : [missingCourse]),
      ...(index.lessonsByConcept.size ? [] : [missingLessons]),
      ...(index.exercisesById.size ? [] : [missingQuestions]),
    ];
    return issues;
  } catch (error) {
    if (error instanceof ContentValidationError) {
      return error.issues
        .slice(0, 12)
        .map((issue) => `${issue.file} [${issue.id}] ${issue.message}`);
    }
    return ['The course draft could not be checked.'];
  }
}

export function courseDraftNextStep(issues: readonly string[]) {
  return issues.length
    ? 'Call save_course_draft again with existing set to the returned id and revision, then fix the listed issues before previewing or publishing.'
    : 'This draft is ready for preview_course, export_course, or publish_course using the returned id and revision.';
}
