import {
  action,
  answerForm,
  card,
  errorFeedback,
  listen,
  options,
  payload,
  type Result,
  request,
  status,
} from './exercise-card.js';
import { element, meta, questionPrompt, rich, ui } from './exercise-copy.js';
import { quizData, review, type Summary, type Turn } from './quiz-data.js';
import { app } from './shell.js';

let conceptId = '';

function questionCard(turn: Turn) {
  const { question, questionNumber, totalQuestions, target } = turn;
  card.replaceChildren(
    meta(turn.title ? `Quiz · ${turn.title}` : 'Quiz', questionNumber, totalQuestions),
    questionPrompt(question.prompt),
  );
  if (question.code) card.append(element('pre', question.code));
  card.append(answerForm(question, ui.submit, target, receive, () => checkProgress(turn)));

  if (turn.feedback) card.append(rich('p', turn.feedback));
  if (turn.saved) status.textContent = ui.saved;
}

// The host may show the tutor's submit_answer result in a separate review frame.
function checkProgress(turn: Turn) {
  const { activityId, conceptId, quizAttemptId } = turn;
  const check = action('Check quiz status', async () => {
    check.disabled = true;
    try {
      const result = await app.callServerTool(
        { name: 'get_quiz_status', arguments: { quiz: { kind: 'lesson', activityId, conceptId } } },
        options,
      );
      if (!check.isConnected) return;
      const data = payload(result);
      const parsed = quizData.safeParse(data).data;
      if (result.isError || !parsed || parsed.stage === 'timed') throw new Error();
      const attempt =
        parsed.stage === 'summary' ? parsed.run.quiz.last.attemptId : data?.quizAttemptId;
      if (!quizAttemptId || attempt !== quizAttemptId) {
        status.textContent = 'Reopen your current quiz in chat.';
        return;
      }
      if (parsed.stage === 'lesson_quiz' && parsed.target.itemId === turn.target.itemId) {
        status.textContent = 'Still waiting for the tutor. Check again in a moment.';
        return;
      }
      handleResult(result);
    } catch {
      if (check.isConnected)
        status.textContent = 'Could not check the quiz. Try again or resume in chat.';
    } finally {
      check.disabled = false;
    }
  });
  card.append(check);
}

function summaryCard(data: Summary) {
  const { last, reviewRequired } = data.run.quiz;
  card.replaceChildren(
    element('h2', last.passed ? ui.passed : ui.practice),
    element(
      'strong',
      `${Math.round(last.score * 100)}% · ${last.correctCount} ${ui.of} ${last.total} ${ui.scoreUnit}`,
    ),
  );
  for (const step of reviewRequired ?? []) {
    card.append(rich('p', `${step.title} · ${step.needed - step.answered} ${ui.remaining}`));
  }
  if (data.nextLesson) card.append(rich('p', `${ui.upNext} · ${data.nextLesson.title}`));
  else if (data.nextStep) card.append(rich('p', data.nextStep));
  if (data.nextLesson || !last.passed) {
    const text = last.passed ? ui.continueMessage : ui.practiceMessage;
    const next = action(last.passed ? ui.continueLesson : ui.practiceAgain, () =>
      request(
        ui.sending,
        () => app.sendMessage({ role: 'user', content: [{ type: 'text', text }] }, options),
        (result) => {
          if (result.isError) throw new Error();
          next.remove();
          status.textContent = ui.continueChat;
        },
      ),
    );
    card.append(next);
  }
  if (!last.passed || !conceptId) return;
  const solutions = action(ui.reviewAnswers, () =>
    request(
      ui.loadingSolutions,
      () =>
        app.callServerTool(
          {
            name: 'review_quiz',
            arguments: { quiz: { kind: 'lesson', conceptId, attemptId: last.attemptId } },
          },
          options,
        ),
      (result) => {
        if (result.isError) throw new Error();
        const { items } = review.parse(payload(result));
        solutions.remove();
        items.forEach((item, index) => {
          const details = element('details');
          details.append(
            element(
              'summary',
              `${ui.question} ${index + 1} · ${item.correct === 1 ? ui.correct : ui.review}`,
            ),
            rich('p', item.exercise.prompt),
          );
          if (item.exercise.code) details.append(element('pre', item.exercise.code));
          if (item.yourAnswer) details.append(rich('p', `${ui.answer} · ${item.yourAnswer}`));
          if (item.correctAnswer)
            details.append(rich('p', `${ui.correctAnswer} · ${item.correctAnswer}`));
          details.append(rich('p', item.solution));
          card.append(details);
        });
      },
    ),
  );
  card.append(solutions);
}

function receive(result: Result) {
  const response = payload(result);
  if (!result.isError && response?.status === 'self_check_required') {
    card.replaceChildren();
    status.textContent = ui.gradingExplanation;
    return;
  }
  const parsed = quizData.safeParse(response);
  if (result.isError || !parsed.success) {
    const feedback = errorFeedback(result);
    if (feedback) {
      status.replaceChildren(rich('p', feedback));
      return;
    }
    status.textContent = card.childElementCount ? ui.retry : ui.unavailable;
    return;
  }
  const data = parsed.data;
  if (data.stage === 'timed') {
    card.replaceChildren(element('p', data.message));
    status.textContent = '';
    return;
  }
  if (data.stage === 'summary') return summaryCard(data);
  conceptId = data.conceptId;
  if (data.stage === 'lesson_quiz') return questionCard(data);
  const finish = () =>
    request(
      ui.grading,
      () => app.callServerTool(data.finishCall, options),
      (result) => {
        if (!result.isError && quizData.safeParse(payload(result)).data?.stage !== 'summary')
          throw new Error();
        receive(result);
      },
    );
  card.replaceChildren(element('p', ui.allSaved), action(ui.finish, finish));
  finish();
}

const handleResult = listen(receive, ui.unavailable);
