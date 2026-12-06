export { checkAuthoredAnswers } from './course/check-authored-answers.js';
export { applyCourseExtension, type CourseExtension } from './course/course-extension.js';
export { buildContentIndex, getLessonPrerequisites, subjectForCourse } from './course/index.js';
export {
  ContentValidationError,
  loadContentFromDirectory,
  loadContentReportFromDirectory,
  loadContentUncheckedFromDirectory,
  parseCourses,
} from './course/load.js';
export { mergePublishedContent, scopePublishedContent } from './course/published-content.js';
export type { ContentIndex, ContentIssue, ContentSourceData } from './course/types.js';
export { contentWarnings } from './course/warnings.js';
