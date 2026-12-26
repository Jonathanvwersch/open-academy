import { expect, test } from 'vitest';
import {
  nextUnfinishedSeriesLesson,
  privateLessonPassComplete,
  seriesPassGuidance,
} from './private-series-handoff.js';

const series = { id: 'maps', title: 'Reading maps' };

test('a private lesson pass is complete only after a full question cycle', () => {
  expect(privateLessonPassComplete(0, 3)).toBe(false);
  expect(privateLessonPassComplete(2, 3)).toBe(false);
  expect(privateLessonPassComplete(3, 3)).toBe(true);
  expect(privateLessonPassComplete(6, 3)).toBe(true);
});

test('passing episode 2 points back to unfinished episode 1', () => {
  const lessons = [
    { id: 'ep-1', title: 'Episode 1', position: 1, complete: false },
    { id: 'ep-2', title: 'Episode 2', position: 2, complete: true },
    { id: 'ep-3', title: 'Episode 3', position: 3, complete: false },
  ];
  expect(nextUnfinishedSeriesLesson(lessons, 'ep-2')).toEqual(lessons[0]);
  expect(seriesPassGuidance({ currentId: 'ep-2', series, lessons })).toEqual({
    next: 'open_draft',
    arguments: { id: 'ep-1' },
    nextLesson: { id: 'ep-1', title: 'Episode 1', seriesId: 'maps', position: 1 },
    nextStep: 'You passed this quiz. Next is Episode 1. Call open_draft with id ep-1.',
  });
});

test('passing a quiz with a later unfinished lesson names that lesson', () => {
  const lessons = [
    { id: 'ep-1', title: 'Episode 1', position: 1, complete: true },
    { id: 'ep-2', title: 'Episode 2', position: 2, complete: false },
  ];
  expect(seriesPassGuidance({ currentId: 'ep-1', series, lessons }).nextLesson).toEqual({
    id: 'ep-2',
    title: 'Episode 2',
    seriesId: 'maps',
    position: 2,
  });
});

test('finishing every series lesson keeps graduation guidance', () => {
  const lessons = [
    { id: 'ep-1', title: 'Episode 1', position: 1, complete: true },
    { id: 'ep-2', title: 'Episode 2', position: 2, complete: true },
  ];
  const guidance = seriesPassGuidance({ currentId: 'ep-2', series, lessons });
  expect(guidance).toEqual({
    next: null,
    nextStep: 'You finished Reading maps.',
  });
  expect(guidance.nextStep).not.toMatch(/[:—–]/);
});

test('a lapsed review at the end of the series keeps the review reminder', () => {
  const guidance = seriesPassGuidance({
    currentId: 'ep-1',
    series,
    lessons: [],
    passHadLapse: true,
  });
  expect(guidance).toEqual({ next: null, nextStep: 'This lesson is still due for review.' });
});
