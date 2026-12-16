---
name: create-course
description: Create a complete Open Academy course from a learner's goal. Guide the intake, review the prerequisite graph, write lessons and assessments, and independently verify the finished course.
---

# Create a course

Own the work from the first conversation to a verified course in this pack. If the author asks for an outline or a single unit, stop at their requested scope.

## Ask what the learner wants

Start with the most consequential unanswered question. For “I want to learn economics,” find out whether the learner wants to understand the national economy, decisions made by people and firms, or another subject. Ask what they want to do with it and what they already know. Use information they already gave you. If a skill diagnostic already scored the topic from 0 to 5, use that map as the starting knowledge. Do not ask again. Go light on or skip sub-skills at 4 or 5, and teach the weaker ones. Record strong sub-skills in `entrySkills`. Agree on the time available and the target finish date. For multiple sessions, ask how much time they have on the days they can study. Ask whether they want spaced reviews. Include practice and a final assessment in the time estimate. If the learner wants a one-off session without reviews, teach it in chat without creating a saved Academy enrollment. Saved Academy course enrollments use the review scheduler. Ask about depth or sources when the answer would change the course. Accept a topic, a list of things to cover, pasted notes, files, links, or a combination. Use these to shape the brief. A request to cover central banks defines scope without supplying evidence for any particular claim.

Record the starting skills in the course YAML under `entrySkills`. Each row has a `skill` and may link an existing `topicId` or recommended `courseId`. Record observable end tasks in `outcomes`. Ask a reviewer to compare the opening lesson and first assessment to these assumptions and flag any undeclared skill.

Express the goal as observable outcomes. Pair each outcome with a fresh task the learner should be able to do by the end. For a learner following economic news, interpreting a new inflation release and calculating a percentage change test different skills.

### Establish what may supply the content

Use the author's wording to choose sources. “Use only my notes” settles the question. When someone supplies material and its role is unclear, ask whether to stay within it or supplement it. A topic alone is enough to begin a researched course.

- **Supplied material only.** Build the course from the chosen notes, files, pasted text or links and ideas that follow from them. Preserve the author’s definitions and emphasis. When a necessary idea is missing or sources conflict, identify the passage and the affected outcome. Narrow the scope, ask for more material or get permission to supplement it. A reviewer can check internal consistency, worked examples and fidelity without introducing outside claims.
- **Research from a topic.** Use the brief to select credible sources, open and read the relevant passages and prefer primary evidence for specific empirical claims. Capture the publisher, title, URL and section or table actually used. If research access fails, identify which claims still lack evidence.
- **A combination.** Use the supplied syllabus, notes or topic list to determine emphasis. Fill agreed gaps with researched sources and attribute additions so the author can see where the supplied material ends.

For a semester of lecture notes, inventory the lectures by week or heading and map each in-scope section to a topic before drafting. Keep the course’s terminology and highlight missing or unreadable lectures. At handoff, account for any supplied sections left out.

Carry that decision into the outline and every review packet. Follow [write-from-sources](../write-from-sources/SKILL.md) for source registration and citations. Use public subject terms for web research and keep private notes in the pack.

## Plan and independently verify the graph

Work backward from the tasks. Give each topic a teachable idea, a representative assessment and the concepts that assessment needs. Reuse existing topics where they teach the same idea. Group topics into units with prerequisites first. Hard prerequisites unlock topics. Soft links identify helpful background. Record easily confused pairs with `confused_with` where appropriate. Register reusable terms and notation with their teaching topic in `notation.yaml`.

**Delegate the graph review.** Start a fresh subagent or separate AI session. First give it the learner's starting knowledge, agreed source scope, outcomes, proposed topics and task stems. Hold back the writer's edges and reasoning. Ask it to derive the required prior skills for every task. Once it returns that derivation, supply the proposed graph. Have it identify missing teaching, unnecessary hard links, cycles, and outcomes without a task. For each disputed edge ask for the exact step in a task that needs it. Fix the graph and send changed paths back for review.

Use the course created by pack initialization where appropriate. Create additional courses with `academy new course` and topics with `academy new topic`. Place topics in the intended course and unit, using `--requires` for direct hard prerequisites. Run `academy check` and inspect graph warnings. Show the learner the reviewed outline, assumed background and a sample end task before drafting. Incorporate their feedback and recheck affected paths.

## Write and verify each unit

For each topic, inspect `academy prereqs <topic-id>`. Create missing lesson and exercise files with `academy new lesson <topic-id>`. Follow [write-lesson](../write-lesson/SKILL.md) and [write-questions](../write-questions/SKILL.md) for explanations, worked examples, practice, quiz and review questions.

**Delegate the factual and assessment review.** Split a large unit among fresh reviewers so every lesson and question has an owner. Give them the learner brief, prior teaching, lesson text, permitted source material and exercise stems with any options. Hold back answer keys, rubrics and the writer's reasoning for the first pass. Ask reviewers to:

- Check each material factual claim against the specific source section, table or figure. Check scope, definitions and assumptions. For a derived claim, show the calculation or counterexample. If adequate evidence is unavailable, flag the exact claim.
- Solve every question from the information available to the learner. For multiple choice, check whether another option is defensible. For open responses, write the essential points a correct answer needs.
- Then compare with the keys, rubrics and feedback. Reproduce discrepancies using the learner grader where available. Flag anything that needs a skill missing from the prerequisite path.

Coordinate these checks with the cold-reader, prerequisite and grading reviews in the specialist skills. In all reviewer prompts, substitute the course’s agreed starting knowledge for generic assumptions about school mathematics or Python. Reuse independent work that covers the same items. Follow [set-weights](../set-weights/SKILL.md) once questions are stable. Repair confirmed errors, including affected lessons elsewhere in the course. Return changed claims, keys and dependencies to an independent reviewer for recheck.

Before accepting a catalog objective, have the reviewer locate the learner task that demonstrates its verb. For a promise to measure runtime, identify the timer, workload and recorded result. Counting memory transfers and dividing by peak bandwidth supports an estimate. Check that conditions stated in the lesson also appear in catalog claims that need them, such as hardware support for a speedup.

## Reconcile the author-only evidence

Save the [author-only evidence record](../write-lesson/SKILL.md#author-only-evidence) while drafting. Start from the outline and recursively follow hard prerequisites to every lesson the learner may need to complete. Inventory those lessons and their exercise banks even when another course owns them. Report assigned and prerequisite-only items separately so shared lessons are counted once. Inventory every learner-facing item and field, including course and concept descriptions, diagrams, multistep contexts, project reflections, paper guides, lab instructions and grader feedback. Map each substantive claim to its exact occurrence and evidence. Mark purely navigational fields as such with a reason. Before delivery have a fresh reviewer compare the inventory against the actual pack, inspect changed passages and verify that each correction received an independent recheck. Count missing items, pending reviews, verified claims and unresolved claims separately. Keep the course audit open while any inventory item is unexamined. State unresolved evidence and its effect on the learner-facing content.

## Verify the whole course

Run `academy check` and the weights verification described in the weights skill. Reconcile the agreed outline with the actual topic, lesson and assessment files, including any project promised to the learner. Check for stubs and unfinished prompts even when the pack validates.

Run the fast learner simulation internally on the authored course:

```sh
academy simulate --pack . --courses <course-id> --profiles diligent,average,placement --out <report-dir>
```

Inspect each profile in `report.json` for `finishedAllCourses` and `violations`. For an unfinished run, locate the first blocked or unfinished activity. If the simulated time budget was too short, increase it. Repair a content defect and rerun the affected profiles. Report an unresolved engine issue explicitly.

**Delegate the final review.** Give a fresh reviewer the agreed outcomes, finished pack and simulation report. Ask them to trace every outcome to teaching and assessment, solve a fresh transfer task for each outcome, and check the simulation results for the intended course and profiles. The simulator uses authored keys. Independent solutions supply the evidence for correctness. Recheck affected outcomes after repairs.

Lead the author through these reviews using the host's subagent or separate-session capability. Give each reviewer a clean context and retain findings keyed to topic, claim or exercise, with the source or derivation, resolution and recheck result. If an independent session is unavailable, identify the pending review and resume it when one is available. In the handoff, summarize what was written, source-checked, independently solved and simulated, and any gaps.
