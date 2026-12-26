export const question = {
  id: 'sum',
  type: 'mc',
  prompt: 'What is two plus three?',
  options: [
    { id: 'opt-91', text: 'Four' },
    { id: 'opt-37', text: 'Five' },
  ],
};
export const review = {
  title: 'Addition',
  questionNumber: 1,
  totalQuestions: 3,
  stage: 'question',
  kind: 'review',
  next: 'submit_answer',
  sessionId: 'session',
  activityId: 'activity',
  question,
  target: {
    kind: 'exercise',
    mode: 'review',
    sessionId: 'session',
    activityId: 'activity',
    exerciseId: question.id,
    expectedAttempt: 2,
  },
};
export const quiz = {
  stage: 'lesson_quiz',
  next: 'submit_answer',
  conceptId: 'addition',
  activityId: 'quiz',
  questionNumber: 1,
  totalQuestions: 2,
  question,
  target: { kind: 'lesson_quiz', conceptId: 'addition', activityId: 'quiz', itemId: 'item' },
};
export const solution = 'Start with two. Count three more steps to reach five.';
export const grade = { outcome: 'correct', correctAnswer: 'Five', solution };
export const nextQuestion = { ...question, id: 'second', prompt: 'What is three plus one?' };

export const lapseResult = {
  ...review,
  ...grade,
  question: nextQuestion,
  questionNumber: 2,
  target: { ...review.target, exerciseId: nextQuestion.id },
  outcome: 'incorrect',
  saved: true,
  hasSolution: true,
  feedback: '',
  answerOptions: { selected: [], correct: ['opt-37'] },
};
