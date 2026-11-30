import { queryOptions } from '@tanstack/react-query';
import { learnQueryOptions } from '../course/queries.js';

export const studyMapQueryOptions = () =>
  queryOptions({
    ...learnQueryOptions(),
    select: (learn) => {
      const focusSubjectTitle =
        learn.activeSubjects?.find((subject) => subject.id === learn.focusSubjectId)?.title ?? null;
      return { ...learn.upNext, focusSubjectTitle };
    },
  });
