import katex from 'katex';

export const ui = {
  loadingReview: 'Loading review…',
  unavailableReview: 'Reopen the activity in chat.',
  activity: 'Study activity',
  resume: 'Continue with my current study activity in chat.',
  resumeReview: 'Call next_activity and continue studying with me.',
  nextReview: 'Next review',
  retryReview: 'Try again',
  continue: 'Continue',
  incorrect: 'Incorrect',
  solution: 'Solution',
  selfCheck: 'Check your answer against the criteria and submit again.',
  unavailable: 'Quiz unavailable. Reopen the lesson quiz in chat.',
  retry: 'Could not confirm the result. Try again or resume in chat.',
  progress: 'Quiz progress',
  line: 'Line number',
  answer: 'Your answer',
  ideas: 'Select the ideas you included in your answer',
  multi: 'Select all that apply',
  submitLast: 'Submit and finish',
  submit: 'Submit answer',
  selectFirst: 'Select an option first.',
  answerFirst: 'Enter your answer first.',
  positiveLine: 'Enter a positive line number.',
  saving: 'Saving answer…',
  saved: 'Answer saved',
  passed: 'Quiz passed',
  practice: 'More practice needed',
  continueMessage: 'Continue to my next lesson.',
  practiceMessage: 'Help me practise the missed steps and retry the lesson quiz.',
  continueLesson: 'Continue to next lesson',
  practiceAgain: 'Practise and retry',
  sending: 'Sending…',
  continueChat: 'Continue in chat',
  reviewAnswers: 'Review answers',
  loadingSolutions: 'Loading solutions…',
  correct: 'Correct',
  review: 'Review',
  grading: 'Grading quiz…',
  allSaved: 'All answers saved',
  finish: 'Finish quiz',
  question: 'Question',
  of: 'of',
  scoreUnit: 'correct',
  remaining: 'practice questions left',
  upNext: 'Up next',
  correctAnswer: 'Correct answer',
} as const;

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

export function rich<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
  const node = element(tag);
  for (const part of text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g)) {
    if (!part.startsWith('$') || !part.endsWith('$') || part.length < 3) {
      node.append(part);
      continue;
    }
    const displayMode = part.startsWith('$$');
    const width = displayMode ? 2 : 1;
    const span = element('span');
    try {
      // Native MathML needs neither a stylesheet nor downloaded fonts.
      katex.render(part.slice(width, -width), span, {
        displayMode,
        output: 'mathml',
        trust: false,
        maxSize: 10,
      });
      node.append(span);
    } catch {
      node.append(part);
    }
  }
  return node;
}
