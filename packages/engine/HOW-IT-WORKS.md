# How the engine works

This guide explains the rules of the engine.

Each rule has a source tag:

- **[MA]**: the rule comes from _The Math Academy Way_ or mathacademy.com.
- **[Ours]**: Math Academy does not publish this rule or number. We chose it.

When you change an engine rule, update this guide in the same pull request.

## 1. Terms

- **Topic**: one unit of knowledge, for example "Partial derivatives". Each topic has one lesson.
- **Step**: one part of a lesson. A lesson has 1 to 4 steps. **[Ours]**
- **Prerequisite**: a topic that a learner must know before another topic. A prerequisite is _hard_ or _soft_. Only hard prerequisites block.
- **Key prerequisite**: a prerequisite that one step uses directly.
- **Encompassing weight**: a number from 0 to 1. It tells how much of a prerequisite a topic's questions practise.
- **Review card**: the memory state of one topic for one learner. It holds the next due date.
- **Session**: the work that the planner gives a learner for one day.

## 2. Course files (`course/`)

A course is a folder of YAML files. The engine loads the folder and checks it.

- `concepts/*.yaml` lists the topics. Each topic lists its prerequisites and its encompassing weights.
- `lessons/*.yaml` holds one lesson for each topic. Each step lists its key prerequisites.
- `exercises/*.yaml` holds the questions.
- `courses/*.yaml` puts topics into units, in the order that the learner sees them.

The check stops a course that has a missing topic, a prerequisite cycle, or a question for a topic that does not exist.

- Write subscripts such as `x_1` in maths, including in `2x_1` and `x_1/x_2`. The check skips identifiers such as `sshd_config` and Unix paths such as `/tmp/x_1`.
- Multiple-choice options can't mix plain and maths numbers (`3 and $-2$`) or write a negative number in plain text (`-1`). Write them in maths: `$3$ and $-2$`, `$-1$`. Inline code and fenced code are ignored by these checks.
- The negative number check skips Unix paths, command flags such as `tail -20`, signals such as `SIGKILL (-9)`, and octal file permissions. A bare integer such as `-9` is allowed when the prompt gives Unix, command line, or process context. The word `signal` alone is not enough.

Topic IDs are global. A topic in one course can use a topic from a different course as a prerequisite.

A new demo learner starts with the pack’s default course, or its first course if no default is set. Opening Learn shows the plan. Selecting Start learning creates the first study session. Returning guests keep their course choices.

## 3. Unlocking (`graph/`)

A topic unlocks only when its full chain of hard prerequisites is complete. **[MA]** The engine checks every level of the chain, not only the direct prerequisites.

A prerequisite is complete when one of these is true:

- The learner completed its lesson.
- The learner has no lesson run for it, and placement or practice gave it at least "assisted" mastery.

When a learner starts a course, the engine also adds the prerequisites from other courses. These are the course's _foundations_. The learner learns them first, in prerequisite order.

## 4. Lessons (`lessons/`)

The learner does the steps in order. Each step has a worked example, then questions.

- A step passes after 2 correct answers in a row. **[MA]** (the number 2 is ours)
- Courses can enable `application_practice`. On the second answer of a streak the learner must solve a standalone difficulty-2 or harder problem when the step has one. The engine prefers doing a calculation or tracing code, then applying the idea to a decision. Tutor help on this problem keeps the first correct answer and offers another application. Previously recorded steps retain the rule in force when their questions were served. **[Ours]**
- Questions get harder after a correct answer and easier after a wrong answer.
- Text answers ignore case and extra spaces by default. An exercise that asks for exact text, such as a tool call, checks case and the text within the answer. Numeric answers accept both minus-sign forms, `-` and `−`. **[Ours]**
- A multiple-choice answer is graded only when every selection is an option id. A display letter or any other value is rejected and not scored. **[Ours]**
- Each passed step earns 15 XP. **[Ours]**
- After 3 wrong answers on one step, the lesson stops. **[MA]** (the number 3 is ours) The learner can try the lesson again the next day.
- If the lesson stops again at the same step or an earlier step, the engine opens a review for each key prerequisite of that step. **[MA]** The lesson stays locked until those reviews are done.
- After the last step, the learner answers an "Explain it" written question. The final graded submission earns 5 XP once per lesson run. **[Ours]**
- Then the learner takes the lesson quiz. A 1-step lesson gives 6 questions. A 2-step lesson gives 3 for each step. A 3- or 4-step lesson gives 2 for each step. **[Ours]**
- The pass mark is 80%. **[Ours]** If the learner fails, they practise each step that had a wrong answer, then take a new quiz.
- Math Academy completes a topic once each knowledge point is passed (The Math Academy Way p.75); we add the quiz as an extra check.
- When the learner passes the quiz for the first time, they earn 1 XP per question on that quiz. The topic is complete and gets its first review card. **[Ours]**
- On Home, each passed step, the final explanation if present, and the passed quiz count as one stage of an in-progress lesson. Home shows the share of stages completed and the next stage. **[Ours]**
- If a saved question was removed from the course, keep the learner's past grades. Replace a pending step question through normal selection. In an open quiz, replace an unanswered question with an unused question from the topic if one exists. Otherwise drop that item. Keep the grade and record the assessment once on Submit, even if the question is gone. If no questions remain, discard the open quiz without recording a grade. The learner can start a new quiz using the current questions. **[Ours]**
- Save the topics planned for a review. Keep the questions that still exist. Fill gaps in mixed review coverage from the planned topics first. Use other due topics only for slots that remain. For an older review without saved topics, look at the remaining questions and saved attempts. If no eligible questions remain, let the learner continue. Earned review XP still counts once. **[Ours]**
- When an MCP card checks a saved review, read the session without changing its questions. Keep deferred reviews unavailable. If a question is missing, wait for the learner to resume the session before repairing the review. **[Ours]**
- When a recovered review ends, rate cards from saved answers, including answers to deleted questions. A card without an answer keeps its due date. If the target time is gone, do not count the answer as slow. **[Ours]**

## 5. Mastery (`memory/mastery.ts`)

Each topic has a mastery state for each of its dimensions (conceptual, math, implementation, transfer). The states, from low to high, are:

`not_assessed` → `introduced` → `assisted` → `independent` → `retained`

- The first answer of any kind moves `not_assessed` to at least `introduced`. A strong first answer can go further, by the rules below.
- An answer is _independent_ when the learner used no hints, got it right first time, and the engine graded it (not an AI grader).
- 2 independent correct answers on different questions give `independent`.
- If the second independent answer comes 3 or more days after the first, the state becomes `retained`.
- An independent wrong answer moves `retained` down to `independent`, and `independent` down to `assisted`. `introduced` and `assisted` do not go down. A provisional `independent` state goes back to `introduced`.
- Hints reduce the credit for an answer. AI-graded and self-graded answers give at most half credit. **[Ours]**
- **Baseline mastery** means the learner passed each knowledge point in the topic. **[MA]**
- **Full mastery** means spaced reviews have built long-term retention over months. **[MA]**
- A completed topic has full mastery when every active review card has FSRS memory stability of at least 60 days. Stability is the number of days until predicted recall falls to 90%. Implicit FIRe credit moves due dates but does not change stability, so it does not count toward full mastery. **[Ours]**
- Otherwise, a completed topic has baseline mastery. Its next review is the earliest due date on an active card. **[Ours]**
- The internal `retained` state is ours. It is not shown as a separate mastery level; an incomplete topic in that state shows as "Proficient". **[Ours]**

## 6. Spaced reviews (`memory/fsrs.ts`)

- Reviews are on by default. When the learner turns reviews off, hide review suggestions and stop scheduling new reviews. Keep existing dates for when the learner turns reviews on again. **[Ours]**
- Keep the existing spacing interval. If saved study has no review date, schedule a check for the next day in the learner’s time zone. Creating a lesson or deck alone does not schedule a check. **[Ours]**

The engine uses the FSRS algorithm (the `ts-fsrs` library) for spaced repetition. **[Ours]** Math Academy uses its own model. Its constants are not public, so we use FSRS.

- The target recall is 90%. The longest gap between reviews is 60 days. **[Ours]**
- Each review answer gets a rating:
  - **Again**: wrong.
  - **Hard**: correct, but with a hint, on the second try, with partial marks, or slower than the question's target time.
  - **Good**: correct, first try, no hint, in time.
- A review activity gives one rating for each topic. The rating is Good if every answer is correct, with no hint and in time. It is Hard if at least 2 of 3 answers are correct. Otherwise it is Again.
- Choosing “I don't remember” during review records an incorrect answer with zero credit. It ends the item immediately and reveals the answer and explanation without a retry or self-check. The card receives Again even if other answers would earn Hard. Normal missed-review scheduling applies. **[Ours]**
- FSRS uses the rating to set the next due date.
- Every dimension of an authored topic needs at least five review questions. Count questions with role `review`, `core`, `practice`, `transfer` or `basics`. Skip lesson-only questions and templates. **[Ours]**
- The planner tracks the last answer to each question across all of the learner's attempts. Answers from lesson steps count too. For a spaced review, the planner uses one pool for each dimension. It includes review, core, practice, transfer, and basics questions. Lesson-only questions and templates stay out of the pool. The planner first looks for questions the learner has not answered in the last 7 days. It picks unseen questions first, then the ones the learner answered longest ago. If two questions tie, it checks roles in this order: review, core, practice, transfer, basics. For an independent learner in that dimension, transfer comes first. If the questions still tie, the lower question ID wins. **[Ours]**
- Recall questions follow their own order based on past results, so the seven-day rule applies only to the other review questions. **[Ours]**
- Reviews that help the learner retry a lesson or revisit a hard prerequisite give basics questions first choice among fresh questions. If all questions are recent, basics questions again get first choice. **[Ours]**
- When a review card gets Again twice in a row, the engine brings the weakest eligible hard prerequisite card due now. If cards tie, choose the alphabetically first topic ID, then the alphabetically first dimension. **[Ours]**

### Skill-map reviews (`skills/activity.ts`)

- Count at most one check per sub-skill per local day. A diagnostic answer can start a next-day check. Keep pending dates for other skills. **[Ours]**
- Practice without a spaced review that day makes a follow-up due the next day. Later practice completes the pending check and schedules another for the next day. A spaced review clears the current check. If the new evidence leaves no follow-up for the skills studied, schedule a next-day check for the first skill in the last answer. **[Ours]**

### Learning speed (`memory/speed.ts`)

- Each learner has one speed per topic across all dimensions. **[Ours]**
- Count an answer when the learner submits it on the first attempt with no hints and a deterministic grader. **[Ours]**
- Count a tutor reply on the current lesson problem as a hint for speed evidence. Keep lesson credit and progress unchanged. **[Ours]**
- Count lesson problems, lesson quiz items, review answers, timed mixed quiz items, and other answers that meet the same rules. **[Ours]**
- Multiply the success count and trial count by 0.8 for each qualifying answer. Add 1 to the trial count. Add 1 to the success count for a fully correct answer. Count the answer once. **[Ours]**
- Use speed 1 until the learner has three qualifying answers. **[Ours]**
- Add 1.6 to the success count and 2 to the trial count. Divide the first result by the second to get the accuracy estimate. **[Ours]**
- At an accuracy of 0.8 or higher, add 5 times the difference from 0.8 to speed 1. Below 0.8, subtract 0.5 / 0.3 times the shortfall from speed 1. Limit speed to 0.5 through 2. Round it to two decimal places. **[Ours]**
- Keep the 2.0 cap as a safeguard. In practice, speed levels off at about 1.71 when a learner gets every qualifying answer right. **[Ours]**
- Keep speed evidence on its own topic. Use a population difficulty factor of 1. **[Ours]**
- Speed scales the progress of successful reviews. **[MA]**
- After a Good or Hard rating, multiply the raw FSRS interval by the topic's current speed. Include the first schedule after a lesson pass. Apply the next-local-day floor and the 60-day cap. Keep the FSRS stability and difficulty values. **[Ours]**
- Keep the normal recovery schedule for Again. **[Ours]**

## 7. FIRe credit through the graph (`memory/implicit-repetition.ts`, `graph/encompassing.ts`)

A review of an advanced topic also practises its prerequisites. **[MA]** The engine gives that practice to the prerequisite cards. Math Academy calls this Fractional Implicit Repetition (FIRe).

- Give FIRe once per review activity per topic. Use the lowest rating saved for that topic in the activity. A replacement question can rate a different card without giving FIRe twice. **[Ours]**

- A Good or Hard review moves credit _down_ to the prerequisites. Their due dates move later. **[MA]**
- When a prerequisite has speed below 1, switch off all positive FIRe credit to it. **[MA]**
- An Again review moves a penalty _up_ to the topics that build on this topic. Their due dates move earlier. **[MA]**
- Apply Again penalties at every speed. **[Ours]**
- The amount is the encompassing weight. **[MA]** With weight 0.4, the card moves 40% of the way to the date that a full review would give. **[Ours]**
- For positive credit, calculate the full review with the target topic's speed before applying the encompassing weight. Use the same speed rules in the planner. **[Ours]**
- A hard prerequisite with no weight in the course file gets 0.5. **[Ours]**
- Credit reaches indirect prerequisites. **[MA]** For each path, multiply the weights along the path. Use the largest result. **[Ours]**
- Keep the card's due date if it would move in the wrong direction. Skip cards that have yet to get their first review. **[Ours]**

Weights come from the questions. **[MA]** For each question, count the prerequisite's steps that the learner must use. Divide by the number of steps in the prerequisite's lesson. Take the mean for all questions. A second, independent pass checks each weight. `academy weights verify` checks the arithmetic. **[Ours]**

## 8. The daily planner (`planner/scheduler.ts`)

The planner sets a time budget for each new session. The default is 60 minutes on weekdays, 300 on Saturday and 60 on Sunday. The learner can change these.

When enrollment selects a course, the next regular session gives that course priority. The planner starts with the first eligible lesson or practice activity in course order that fits the time budget. In this case, it defers the timed mixed quiz. If no activity qualifies, the usual rules apply. **[Ours]**

Creating a regular session uses the enrollment preference once, even if no activity fits. Viewing the plan, resuming a session, choosing a specific lesson or requesting reviews does not use it. The priority applies only while the selected course is active and in the study plan. **[Ours]**

Home and the daily plan show a course with an active placement test first. Otherwise, they show the selected course if it is in the active study set. If it is outside that set, they show the first active course in curriculum order. If the set is empty, they use the saved selection when available. **[Ours]**

When MCP creates a scheduled session for an active published course in the study plan, it gives that course priority again. It plans study for that course and its required foundations. It ignores the subject preference for this plan. The learner keeps other enrollments and the saved subject preference. A new local day alone does not close the scheduled session. When MCP creates a new regular plan for a published course, it closes earlier scheduled MCP sessions. A standalone lesson can stay open alongside the scheduled plan. **[Ours]**

When the learner calls `get_next_activity` without arguments, MCP checks the latest active MCP session. Unfinished work includes planned activities, work in progress, a saved final answer or quiz to continue, and deferred reviews. After midnight, MCP can resume valid work through the seventh local calendar day after the original start date. This lets a learner return on the same weekday next week. A review resumes at its first unanswered question. An explicit session, course or deck selection takes priority. **[Ours]**

From the eighth day, or if the saved content is no longer valid, MCP closes the old session. It moves the remaining usable activities into a new session in their original order. Each activity keeps its ID, attempts and progress. Finished activities stay in the old session. If no usable work remains, MCP looks for the next work. The response can include `resumeMessage` to tell the learner whether MCP resumed the session or carried work forward. **[Ours]**

Each overnight return starts a new sitting. The original session start still determines the seven-day limit and the session XP period. Count the previous sitting through its last saved answer or activity completion before the next local midnight. An answer to a saved question after midnight cannot extend the earlier sitting, even if it finishes the session. If no work remains, MCP closes the session at the last recorded completion time. If there is no completion time, it uses the session start time. **[Ours]**

MCP shows the completion once if the last recorded finish was less than five minutes ago on the learner’s current local day. Otherwise it offers the next work immediately. A due review has priority if reviews are enabled, the learner has no pause and the review fits the session budget. If it does not fit, the regular planner selects work. A learner can still request a longer review with `reviewNow`. MCP does not save an empty plan. **[Ours]**

After a published lesson quiz pass completes the activity, the planner checks for newly available lessons. It replans the remaining time with the same course priority. Grading and continuation can start a planned activity automatically. The planner marks such a lesson slot as skipped and can replace it. It keeps automatically started reviews available to answer. **[Ours]**

A replan keeps lessons already in progress before grading. It excludes those lessons and completed lessons from the enrollment choice. If the planner has not loaded the newly selected course, session creation asks the learner to retry and keeps the preference. **[Ours]**

The usual order follows.

1. **Timed mixed quiz.** Reserve time for the chosen lesson before checking if the pending quiz fits. Put the quiz first if it fits. Count its minutes against the budget. Count it as one of the 6 activities. **[Ours]**
2. **Chosen lesson.** Add the chosen lesson next, if there is one. Its time counts against the budget.
3. **Unfinished lessons.** Resume lessons in progress first. Review the key prerequisites that block a stopped lesson. **[MA]** Then add eligible lesson retries that have waited 2 or more days. **[Ours]**
4. **New lessons.** At most 2 new topics in one session. **[Ours]** The planner teaches unlocked core topics before supplemental topics and does not skip topics. **[MA]** The curriculum balances core and supplemental topics. **[MA]** The planner spreads lessons across units and subjects. It does not put two easily confused topics on the same day. **[MA]**
5. **Ready retries.** Stopped lessons that can now be tried again.
6. **Reviews.** Due review cards, overdue cards first. Reviews can use at most 30% of the budget. **[Ours]** Overdue reviews can go past this limit.
7. **Other work.** Projects and papers, if time is left.

Rules that apply to the whole plan:

- **Lessons replace reviews.** A planned lesson can practise a due topic enough to move its due date past today. Then the planner does not add a separate review for that topic. **[MA]**
- A learner can pause automatic reviews until a time or during recurring local quiet hours. The planner defers regular and multistep reviews. Review cards keep their due dates. A learner can continue a review they already answered in, or choose to review during a pause. **[Ours]**
- A learner can request a review for one due topic. The planner resumes an open review for that topic or selects eligible questions for it. If none are available, it reports that no questions are due. **[Ours]**
- **Early reviews.** The planner can add a review that is not yet due, but only if it covers 2 or more due topics that nothing else covers. **[MA]** (the number 2 is ours)
- **Mixed reviews.** The planner puts reviews into groups of up to 3 topics, taken in turn from each course. **[MA]** (the number 3 is ours)
- **Size.** A session has at most 6 activities. **[Ours]**
- **Replan.** When the learner finishes or skips work, the planner plans the rest of the day again. It does not repeat work that the learner finished.

**Current activity.** The session shows a completed lesson that is not yet confirmed first. If none is waiting, it shows a final question that is waiting for Continue. Otherwise, it shows the active activity. A `?activity=` link opens another activity only when nothing is pinned.

**[Ours]** Continue in the lesson runner shows the final question, or completes the lesson if none remains. Continue after the final question returns to the lesson quiz.

**Projects and papers.** A passing project check makes its concepts at least `assisted`. A project is complete only when all tests pass and every metric meets its threshold. Show a paper rubric only after the learner submits a summary. Submitting a summary completes the paper activity. **[Ours]**

## 9. Timed mixed quizzes (`quizzes/`)

### When the quiz appears

- Offer a quiz about every 150 eligible XP. **[MA]**
- Count XP from lesson steps, "Explain it" submissions, review answers, and completed lesson or review activities. Count mixed review activities as reviews. Exclude all other XP. **[Ours]**
- Subtract 150 XP from the eligible balance when the learner finishes an original timed quiz. Carry the excess into the next cycle. **[Ours]**
- The quiz offer reads XP totals through the last original quiz and since that quiz, so it keeps the carry without loading XP events. It reads question keys and topics from past quizzes, not the question text.
- Aim to offer the quiz when the eligible balance reaches 150 to 180 XP. The simulator checks this 30 XP window when enough topics qualify and the quiz fits. Eligibility continues past the window. **[Ours]**
- Keep at most one quiz pending. Leave lessons available when the quiz cannot run. **[Ours]**

### Which questions appear

- Mix topics from earlier study and recent study. **[MA]**
- Use only authored topics from completed lessons or effective confirmed placement credit. Exclude legacy placement grants. **[Ours]**
- Start each topic with weight 4 in the current course and weight 1 elsewhere. Divide its weight by 1 plus its previous quiz item count. Count items from originals and retakes. **[Ours]**
- Use a fixed seed to rank the topics by weight. Skip any pair where one topic encompasses the other. **[Ours]**
- Ask 8 questions from 8 topics. Use auto-graded multiple-choice, numeric or expression questions. Skip lesson-only questions. **[Ours]**
- Select two distinct questions per topic. Ask one now and keep the other in reserve for a retake. Skip prompts that appeared in earlier quizzes. Keep an original quiz's reserve prompts out of new quizzes if the learner missed any question. **[Ours]**
- Wait if fewer than 8 topics meet these rules. **[Ours]**
- Start at difficulty 2. Use the latest original quiz score to set the next difficulty. Raise it one level if the score exceeds 80%. Lower it one level if the score is below 80%. Keep it unchanged at 80%. Keep the level between 1 and 5. Prefer questions near that level. **[Ours]**

### Time, score and reviews

- Add the target times for the 8 questions. Use 90 seconds for each missing target time. Multiply the total by the learner's extra-time setting. The multiplier defaults to 1. Round planned minutes up. **[Ours]**
- Save the deadline when the learner starts. Keep it on refresh and when a question changes. Reject answers on the server at or after the deadline. Count late and unanswered live questions as wrong. **[Ours]**
- Show the timed quiz as in progress on Home once the learner has opened its timed attempt. **[Ours]**
- Keep saved answers when questions are deleted. Before the deadline, replace an unanswered deleted question with a fresh question from the same topic. If none is available, drop the question. Drop any still-deleted unanswered question at expiry. Do not rate it or require a follow-up. **[Ours]**
- Send the question ID with the answer. If the question changed, reject the old answer. Show the message and load the current question. An older tab can send a position without an ID only for an unchanged question. **[Ours]**
- Accept answers in question order. Measure each answer's time from the start or from the preceding answer. Allow the learner to finish when all answers arrive or time expires. **[Ours]**
- Keep hints, the tutor and lesson links out of the timed quiz. After grading, let the learner review the questions they answered, their saved answers and the solutions. Keep unanswered and reserve questions out of that review. **[Ours]**
- Rate each wrong answer Again. Rate a correct answer Hard when its time exceeds the question's target. Rate other correct answers Good. Apply normal FIRe credit for Good. **[Ours]**
- Make a follow-up review due immediately for each missed topic. **[MA]**
- Make a follow-up review due immediately for each slow correct answer at every speed. Apply speed only when the quiz uses the FSRS due date. Skip suspended cards when the quiz rates, gives FIRe credit, or schedules reviews. **[Ours]**
- Divide the correct answers by the number of questions left after drops. If none remain, the score is zero. Multiply the original planned minutes by the score and round to the nearest whole XP. Award the XP once. **[Ours]**

### Retake

- Offer an optional retake. **[MA]**
- Allow one retake if the learner missed at least one question and finished all follow-up reviews. Use the fresh reserve questions on the same topics. Replace a deleted reserve with a fresh question from its topic. Leave out the topic if none is available. A retake gives no XP and leaves the quiz cadence unchanged. **[Ours]**
- Keep the end-of-lesson quiz separate. **[Ours]**

## 10. Placement (`placement/`)

A new learner can take a placement test for a course. It has at most 16 questions. **[Ours]**

### The test

- The engine starts near the middle of the undecided topics. It prefers authored diagnostic questions and follows a correct answer with a separate hard-prerequisite probe when available. **[Ours]**
- A correct answer marks its topic as known. After a correct answer on a dependent and an independent correct answer on its prerequisite, the engine can infer the hard prerequisites of the second topic. Other branches remain undecided. **[Ours]**
- A wrong answer marks the topic as unknown, and also all the topics that build on it. **[MA]**

### Placement credit

Each known topic gets placement credit, stored as a grant. A grant has an origin and a state.

- A grant is _direct_ when the learner answered a question on that topic. **[Ours]**
- A grant is _inferred_ when correct answers on a dependent and its prerequisite gave the credit. **[Ours]**
- A grant is _confirmed_ when the direct answers were correct, on time and without conflict. **[Ours]**
- A grant is _conditional_ when a correct answer was too slow. **[MA]**
- A grant is also _conditional_ when a hard prerequisite of the topic got a wrong answer. **[MA]**
- An inferred grant is always _conditional_. **[Ours]**
- A question without a target time is never too slow. **[Ours]**
- Each known topic gets `independent` mastery and a review card. **[Ours]**
- Conditional credit gives _provisional_ mastery. **[Ours]**
- One later independent correct answer on a conditional topic confirms its grant. **[Ours]**
- An independent answer uses no hints, is the first attempt, and is graded without AI. **[Ours]**
- An answer without a stored attempt still counts as evidence for its topic. **[Ours]**
- A topic with any confirmed grant stays confirmed. A later grant does not change this. **[Ours]**

### Withdrawal

A _withdrawn_ grant gives no credit.

- One independent wrong answer on a conditional topic withdraws its grant at once. **[MA]**
- A wrong review answer on a later topic does not withdraw credit by itself. **[Ours]**
- That answer queues a targeted review for each conditional key prerequisite of its step. **[Ours]**
- A failed targeted review withdraws the grant of that prerequisite. **[Ours]**
- Withdrawal also withdraws the conditional topics that build on that topic through hard prerequisites. **[MA]**
- Withdrawal never removes confirmed credit. **[Ours]**
- Withdrawal never removes a topic that has a lesson run. **[Ours]**
- One withdrawal changes everything below together. If one part fails, nothing changes. **[Ours]**

### After withdrawal

- A withdrawn topic does not count as complete. **[MA]**
- A withdrawn topic does not unlock the topics that build on it. **[MA]**
- The engine rebuilds its mastery from the answers that remain, without the placement answers. **[Ours]**
- Its review cards are suspended. The planner skips them until the learner completes the lesson. **[Ours]**
- New credit from a later placement test also ends the suspension. **[Ours]**
- The planner puts the topic back in the plan, in prerequisite order. **[MA]**
- Planned work that needs the topic is skipped. **[Ours]**
- A completed course that contains the topic opens again. **[Ours]**
- The course page tells the learner why the topic came back. **[Ours]**
- Course and placement pages show the current credit. **[Ours]**

### What withdrawal keeps

- Answers stay unchanged. **[Ours]**
- Review history stays unchanged. **[Ours]**
- XP stays unchanged. **[Ours]**
- The placement test record stays unchanged. **[Ours]**

### Skill levels

A quick session can gauge 4 to 10 sub-skills and usually takes 3 to 5 questions. The scale is 0 unaware, 1 heard of it, 2 can follow along, 3 can do with help, 4 can do independently, and 5 can teach it or handle an edge case. **[Ours]**

- The first answer after a short lesson counts as level 1 practice. The engine uses the saved map for the same topic and keeps any unfinished diagnostic open. The skill ID must be on that map. If no map exists, the engine creates a map ready for practice. The answer records whether the learner got an explanation. **[Ours]**
- The diagnostic places a starting level in one sitting. A later rise needs two correct answers at the new level or higher. At least one of those is unaided and either from a later local day or from spaced review. An omitted day uses the learner's local calendar day. A hint caps an award at 3. An explanation caps an award at 2. **[Ours]**
- Same-day practice that has not yet raised a level is banked as `pendingLevel` on that sub-skill. It is the highest earned practice award still above the current level. By default, `teachFirst` lists sub-skills without banked practice before those waiting on a later-day or spaced review check. **[Ours]**
- A resumed diagnostic keeps all saved answers in order. If a chat changes or omits a saved answer in its list, the engine rejects the list. Read the latest map before adding an answer. **[Ours]**
- The diagnostic ends immediately if every answer so far is unknown or incorrect, even after one question. It also ends after 3 or more questions if the last 2 answers are unknown or incorrect and no correct answer demonstrated a level above 2. **[Ours]**
- When the diagnostic ends or during later practice, a miss on the latest question takes priority. The engine moves the first sub-skill in `teachFirst` that the question tested and that does not use Socratic teaching to the front, even if it has banked practice. It sets `teachNowSkillId` so teaching starts on that sub-skill immediately. **[Ours]**
- The first diagnostic question is at demonstrates 1 or 2. A later question can use a lower demonstrates value on a new sub-skill, or on the same sub-skill after an incorrect or unknown answer. The engine rejects a lower demonstrates value only when every named sub-skill already had a correct diagnostic answer at a higher demonstrates value. **[Ours]**
- During the diagnostic, a miss caps a higher correct answer on the same sub-skill, because nothing was taught between the questions. After that, an unaided miss at or below the current level lowers it by one. A miss on a harder question does not. A poor spaced review, rated Again or Hard, also lowers the linked sub-skills by one. The stored level stays put when old practice answers roll off the recent history. **[Ours]**
- Levels 0 to 2 are taught with a worked example first. Level 3 uses a partial example the learner finishes. Levels 4 and 5 start with a question and hold the answer until the learner asks to be told. **[Ours]**
- "I don't know" with no correct answer is 0. A wrong attempt with no correct answer is 1. An unchecked sub-skill stays unchecked. **[Ours]**
- Course topics use the same scale. Lesson viewing is 1. Help or a partial success is at most 3. Independent or retained mastery is 4. Level 5 comes only from an unaided edge-case or teaching answer on a skill diagnostic. A topic with an unchecked dimension is at most 2. **[Ours]**
- A finished diagnostic can seed placement. A linked topic at 4 or 5 is known and is not asked again. A probed topic below 4 is unknown and is not asked again. Those seeded answers do not count toward the 16-question limit. A course topic linked to the diagnostic is placed out only when every sub-skill is at least 4. **[Ours]**
- Reading the skill map with no diagnostic, topic, or course uses the active course. If no course is active, it returns the latest saved diagnostic, or an empty map when none is saved. Study MCP requests an empty map for a topic or course without saved skills, including the active course when no selector is given. Other callers still get an error for an unknown topic or course by default. An unknown diagnostic ID always gives an error. **[Ours]**
- The map is `name [██░░░░░░░░] 1/5 heard of it`. Two cells fill for each level. **[Ours]**

## 11. XP and streaks (`progress/`)

- Reviews and other scored activities use this scale. Lesson steps give XP as in section 4. Timed mixed quizzes use the rules in section 9. Papers and projects do not use the activity XP scale.
- The shape of the activity XP scale follows _The Math Academy Way_, chapter 22, pages 311–313. **[MA]**
- Let P be planned XP. Score is the share of the activity's current questions, among those the learner answered, that were right on the first try. If review recovery replaced every answered question, the score uses the replaced questions the learner answered instead. **[Ours]**
- A perfect score gives 1.25 × P. A score of 0.8 or higher gives P. A score of 0.6 or higher gives 0.75 × P. A score of 0.4 or higher gives 0.25 × P. A lower score gives 0 XP. Round scaled XP to the nearest integer. **[Ours]**
- A penalty applies when at least 3 wrong answers were each submitted in under 4 seconds, and they make up at least half of all answers saved under the activity, including answers to questions later removed during review recovery. The first penalty that local day is −round(0.5 × P). A later penalty that day is −P. Answers without a recorded duration do not count as rushed. **[Ours]**
- The daily XP goal is the day's time budget. Progress toward the goal uses net XP.
- A day counts for the streak when the learner earns positive XP from course work or answers a skill-map question during a diagnostic, practice or review. Each local calendar day counts once, even when the learner does both. Penalties do not break a streak. **[Ours]**

## 12. Tutor context

[Ours] The engine prepares context for Fable. Fable cannot see recall questions or placement questions. Before a final answer, Fable gets the authored hints and no solution. After a wrong answer with a retry left, Fable also gets the learner's answer, the verdict and the feedback. After a final answer, Fable gets the learner's answer, the verdict, the feedback and the solution, and no hints. Fable sees options in the same order as they appear on the screen.

[Ours] When the learner can retry a wrong answer, the engine withholds the authored feedback and shows a nudge. Fable and the hint generator get the same nudge, even when the learner resumes an older session. For an `explain` exercise, the learner still gets coaching and rubric feedback during a retry. Correct answers and final wrong answers keep the full feedback.

[Ours] The engine builds a hint prompt from the exercise, its authored hints, recent mistakes and any prior answer. It sends the solution only after a final answer. When MCP cannot get an authored hint, the connected tutor can supply a short hint of its own. The engine records that hint as help for the current practice or review question.

[Ours] During a fixed-order review, the tutor loads the current question and one upcoming question together. It can show an independent question while saving a choice or a written self-check that meets every scored criterion. An outstanding self-check or retry keeps the learner on the current question. The engine checks the session, exercise order and attempt number before accepting an answer from a buffered turn. A quiz follow-up can show the first question of the next review activity early. The active review must finish before the connected AI can save an answer to the preview.

[Ours] A placement answer can change which question comes next. The engine selects that question after grading and returns it with the save. It also returns the next recorded check when a learner studying in chat needs another check on the same lesson step. When the learner passes the step, teaching resumes before the next check.

[Ours] For an explain answer, the host judges the text with the authored rubric. The engine scores the returned criteria and uses its grader if the host cannot judge the answer.

[Ours] The engine compares a submitted formula with the answer key at sampled values. It checks each variable at both ends of its declared range or at each value in its list. It also checks both variables in each pair together, using the ends of their ranges or lists. It holds the remaining variables at their middle values. It also checks random combinations. It skips a sample if any part of the answer key has no finite real value. The submitted formula must have finite real values at every step on the remaining samples. A later calculation cannot hide an earlier division by zero.

### Learner memory **[Ours]**

A browser and a connected AI app share the learner’s saved preferences. During tutoring, the connected app can save lasting teaching preferences based on repeated choices, corrections or feedback. The learner can inspect, correct or forget them in Settings or in chat. A request for this session can override a standing preference until the session ends. A request with an end time expires at that instant. For each teaching preference, a session override wins over a time-limited account override, which wins over the standing value. Within the same scope the latest active instruction wins.

“No reviews tonight” pauses automatic review offers until the next local date. Recurring quiet hours use the learner’s local clock and can span midnight. The learner can still request a review or continue one they started. The pause leaves the cards’ due dates intact.

A learner can save a short note about a teaching approach, a concept to revisit, or where to resume. A session has one handoff with a next step. Each note records its creation time and source. Notes can refer to a course, a concept, or a study session. The study tools read the live session to find the actual unanswered question. When a session has ended, the tutor can reopen an unfinished topic in a new session. If the learner has since completed the topic, the tutor returns to the current plan. The lesson overview can recall up to three relevant notes. A study note never awards mastery or XP.

To suggest an approach for a topic, the engine examines up to 30 recently rated or updated approach notes in scope from the past 90 days. Each suggestion includes the IDs of the notes that support it. It requires helpful feedback for examples from at least two distinct local dates and withholds a suggestion if that history contains unhelpful feedback for the approach. Editing the note clears its rating. If the note changes before the learner rates it, the learner must review the new version before changing its rating. A learner can change or delete the underlying evidence. This threshold is a product rule. Suggestions stay separate from standing preferences.

## 13. What the engine does not do

The engine does not use a database, HTTP or an AI model. The host app does these jobs:

- It saves learner data.
- It runs the AI grader for written answers.
- It runs the AI tutor (Fable).
- It runs the web pages.

The engine reads and writes mastery and review state through `LearnerStore`. `CoreStore` adds attempts, hint evidence, XP events, settings and course enrollments.

`SessionStore` adds sessions, activities and the facts the planner needs. It reads recent attempts, completions and review logs. It also reads the last answer time for each question and the last answer for each recall question. The engine builds the planner state. Home uses the active session for the learner’s local day. MCP can also resume unfinished work from a previous day.

`LessonStore` adds lesson runs, problems, quiz attempts, quiz items and flags for required reviews. The engine runs lessons and repairs saved questions that no longer exist. The host gives the engine the grade, the clock, random numbers and new IDs.

`PlacementReviewStore` adds diagnostic runs, placement grants, review logs and review card edits. The engine records graded exercise answers, completes reviews and withdraws placement credit.

`FlowStore` adds timed quiz runs, items and links to completed follow-up reviews. The engine offers and runs timed quizzes in `quizzes/`. Starting, answering and finishing a quiz, and starting its retake or follow-up reviews, use the same learner lock as session start.

`CourseStore` adds project and paper progress, completed activities and the evidence for course progress. The engine builds Home, the course catalog and course pages from this state. Home replans the remaining session if a planned lesson no longer meets its prerequisites. Done today shows the topics from completed mixed reviews. It gets timed quiz XP from the original run's XP event, not from a retake.

Course reads check whether courses are complete and update enrollments when needed. Stub topics do not count toward course completion. If a completed course gains an incomplete authored topic, the engine reopens it for planning. Starting a specific course from the beginning abandons its active placement test before saving the enrollment. The older active-course start does not abandon placement tests.

A lesson preview can show the first question before a run starts or while that same question is still open. The engine checks again before opening a standalone session for the answer. If the lesson has advanced, the learner resumes the saved lesson. **[Ours]**

Published course enrollment and catalog starts through MCP select the course for study. Selecting an active published course replaces only the scheduled MCP session it supersedes. The learner keeps saved progress. Web sessions, standalone lessons, requested reviews and quiz follow-ups remain available by ID. An explicit request for the previous scheduled session can follow the pending switch or its direct replacement. Other ended sessions return their own recovery instructions. Repeating enrollment keeps a session from the current local day when its activity belongs to the selected course. A later activation can switch the scheduled plan. Closed sessions keep earned results and reject new progress. For a mixed review, all topics must belong to that course or its required foundations. Setting `makeActive` to false on `enroll_published_course` keeps the current selection and session. The HTTP catalog start also keeps them. Starting a completed catalog course through MCP restores it to the study set if it has unfinished topics. If all topics are complete, the learner can review the course without closing the current session. **[Ours]**

A transaction gives the engine a store for that transaction. All its reads and writes use that store. If a transaction throws, its changes roll back. A nested transaction can roll back while the outer transaction continues.

The API store uses PostgreSQL. It locks the learner row when a flow asks for a learner lock. It locks the session row for progress and explicit replans. To resume or end a session, the engine locks the learner first and then the session. It reads the current sitting under both locks so that ending a session uses the latest saved study time. It locks the lesson run when a command changes a run or repairs a saved question. A problem answer also locks the problem row. The `memoryStore()` function keeps state in memory and runs transactions one at a time. A memory transaction store closes when its callback ends. A learner can earn XP only once for a given source key.

Starting placement locks the learner row. Answering a placement question locks the diagnostic run. Withdrawing placement credit rebuilds mastery and suspends review cards in one transaction.

## 14. How we check the engine

The simulator runs 13 simulated learners for up to 120 days each. Eight learners study courses, including one who answers quickly and often gets questions wrong. Five learners follow scripts, for example a learner who is placed too high or a learner who takes a timed quiz again. The learners follow fixed rules and use a fixed random seed. A fake grader marks written answers. No AI is used.

The simulator has two drivers:

- **Direct (the default).** The simulator calls the engine directly. Each learner gets a new in-memory store. This driver does not use the app, a database or API keys, so it is fast and it runs in the unit tests.
- **HTTP.** The simulator sends requests to the real app, and the app keeps its data in PostgreSQL. This driver checks that the app does the same thing as the engine.

Choose a driver with `--driver direct` or `--driver http`. Both drivers use the same simulated clock. Each request gets its own random numbers. The seed comes from the learner, the day, the request and how many times that same request came before on that day. The direct driver gives these random numbers to the engine. It does not change the global random function.

Run the memory simulation with `pnpm academy simulate`. The API runner also accepts `--driver http` with `pnpm --filter @academy/api simulate`. Both commands accept `--days`, `--profiles`, `--courses` and `--out`, and write `report.json` and `report.md` to the output directory.

The in-memory store copies two PostgreSQL details, so that both drivers see the same values. Decimal numbers that PostgreSQL keeps with single precision are rounded in the same way. JSON values have their keys in the order that PostgreSQL gives them. The direct driver makes IDs that look like the IDs that PostgreSQL makes.

When you change the engine, run both drivers on the same code. Remove `generatedAt` and `runtimeMs` from both reports. The two reports must then be the same, byte for byte.

After every activity, the simulator checks 28 rules (P1–P28). Examples: no topic opens before its prerequisite chain is complete, every due review is planned or covered, and no session goes over its budget. Two runs of the same code must give the same result.

## 15. Multistep problems

A multistep uses one complex context and presents one part at a time. Each part tests one skill from an earlier topic and links to that topic's lesson. A result credits or penalizes only that part's topic. The activity does not teach a new idea or give a worked example. A stuck learner returns to the topic's lesson in reference mode. There is no "I don't know" button. **[MA]**

The author writes 3–6 parts with at least two distinct topics. **[Ours]** The planner offers a multistep only when every part topic is complete, including topics completed by placement, and the learner has not done that multistep in the last 30 days. It offers one when at least two part topics have a review card due today in a dimension that a part tests. A multistep is skipped if any part overlaps a remediation (prerequisite-recovery) review; remediation reviews are never trimmed. It replaces only those due card dimensions. If an ordinary review also covers other due dimensions, the planner keeps it without the questions that the multistep tests. It scales the review's planned and adjusted minutes by the remaining question count and rounds them up. The multistep's minutes count against the same 30% review cap as ordinary reviews. A session has at most one multistep. Its planned time is the sum of the part estimates plus 2 minutes, rounded up to a whole minute. **[Ours]**

The first answer to each part sets that part's review rating: Good when correct and Again when wrong. The engine uses the normal review path for FIRe, speed and mastery evidence. Activity XP depends on the share of parts correct on the first try and uses the tiered activity XP rule. **[Ours]**

The session keeps the context above the current part and links to that part's lesson. On a small screen, the context can collapse. The tutor follows the same rules as for a review question. The simulator answers each part using the learner's skill for its topic and checks that every multistep topic is complete before it is offered. **[Ours]**

The connected AI continues a saved Explain it response and closes the study activity after a passed quiz. When it resumes an older lesson with both saved, it can close the activity without grading again or awarding more XP.

The connected AI gets the current question and one upcoming question for an open lesson quiz. Use the question target only for the first answer. To change a saved answer, use its target from `savedAnswers`. Saving or editing an answer returns the updated pair. The quiz grades the answers when the learner finishes it.

When a learner asks the connected AI to hold a lesson question, Academy saves the hold on that question without saving an answer. The connected AI needs the learner's explicit permission to submit an answer or record assistance after the hold. The learner can still answer directly in the app.

When a learner asks their connected AI to explain the current lesson practice problem, Academy marks it as assisted and shows the worked solution. This earns no credit and does not count as a wrong answer. The learner can continue with another practice problem.
