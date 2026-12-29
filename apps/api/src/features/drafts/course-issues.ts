import {
  ContentValidationError,
  checkAuthoredAnswers,
  parseCourses,
} from '@open-academy/engine/node';
import { reviewDraft } from '../authoring-review.js';

const missingCourse = 'Add a course file at courses/<id>.yaml.';
const missingLessons =
  'Add authored lessons at lessons/<concept-id>.yaml and set status authored on those concepts.';
const missingQuestions = 'Add practice questions at exercises/<concept-id>.yaml.';

function inspectDraft(files: Record<string, string>) {
  try {
    const index = parseCourses(files);
    const issues = [
      ...(index.courses.length ? [] : [missingCourse]),
      ...(index.lessonsByConcept.size ? [] : [missingLessons]),
      ...(index.exercisesById.size ? [] : [missingQuestions]),
    ];
    return { issues, index };
  } catch (error) {
    if (error instanceof ContentValidationError) {
      return {
        issues: error.issues.map((issue) =>
          `${issue.file} [${issue.id}] ${issue.message}`.replace(/[:—–]/g, ' '),
        ),
      };
    }
    return { issues: ['The course draft could not be checked.'] };
  }
}

export function courseDraftIssues(files: Record<string, string>) {
  return inspectDraft(files).issues;
}

function answerIssue(failure: string) {
  // The grader includes the full result JSON. Keep the exercise and the
  // conflicting answer or category without echoing long feedback strings.
  return failure
    .replace(
      /: authored answer graded .*/u,
      ' failed grading. Check the authored answer and common_wrong entries.',
    )
    .replace(/, got \{.*/u, '. Check the common_wrong answer and category.')
    .replace(/[:—–]/g, ' ');
}

export async function savedCourseIssues(files: Record<string, string>) {
  const { index, issues } = inspectDraft(files);
  if (index) {
    try {
      const { failures } = await checkAuthoredAnswers(index);
      issues.push(...failures.slice(0, 12 - issues.length).map(answerIssue));
    } catch {
      issues.push('The draft was saved but its answers could not be checked.');
    }
  }
  return issues.slice(0, 12);
}

export function courseDraftNextStep(issues: readonly string[], author: boolean) {
  if (issues.length) {
    return `Fix the listed issues. ${reviewDraft} Call save_course_draft again with existing set to the returned id and revision.`;
  }
  const next = author
    ? 'Use preview_course or export_course. Ask before making all files public with publish_course using this id and revision.'
    : 'Use preview_course or export_course with the returned id and revision. Publishing requires sign-in. Call sign_up if the learner wants to publish.';
  return `${reviewDraft} ${next}`;
}

export function formatValidationIssues(issues: readonly string[], limit = 12) {
  const shown = issues.slice(0, limit);
  while (true) {
    const remaining = issues.length - shown.length;
    const lines = remaining
      ? [...shown, `... and ${remaining} more validation issue${remaining === 1 ? '' : 's'}`]
      : shown;
    const message = lines.join('\n');
    if (message.length <= 7000) return message;
    shown.pop();
  }
}
