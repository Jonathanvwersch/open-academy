# Build your own course

A course pack is a folder of topics, lessons and practice questions. You can write it yourself or give this guide to a coding assistant that can edit files and run commands.

## Build through the MCP connection

Give one-off explanations and single quick lessons immediately without asking about format. If they want to learn a subject properly or the plan needs more than 3 lessons, ask once before building and wait. Skip the question if they already chose. Respect their choice. For several big subjects, suggest one course on their top priority, teaching its first lesson now with consent and adding the others later. Skip study offers when building only. Recommend the course by default. Replace `<topic>` with their subject.

> I can set this up two ways.
> Quick lesson. Ready in seconds, and you can start right now. Good for trying a topic out.
> Full course. Takes a few minutes to build. It teaches things in the right order, double-checks the answers, tracks your progress and brings things back for review so you remember them. You can share it too.
> For learning `<topic>` properly, I'd go with the course. Which would you like? You can always turn a quick lesson into a course later.

If they choose lessons, pass `learnerChoice` set to `lessons` on each series save with `save_private_lesson`. Use `build_from_lesson` if they later want a course. For a course, continue below.

1. Read `academy://guides/build-a-course` or call `read_course_authoring_guide` when the client cannot read MCP resources. Agree on the learner’s goal, what they already know, how much time they can spend, and when they want to finish. Ask whether they want spaced reviews after studying. Reuse details they already gave you. If a skill diagnostic was already run, its 0–5 map is the starting knowledge. Go light on or skip sub-skills at 4 or 5, teach the weaker ones, and keep those topic links so placement does not test them again. If they ask for a short course, ask what “short” means to them.
2. Propose an outline that fits the budget, including time to practice and take a final quiz. For an hour today, pick one outcome and teach it in a single sitting. For a week, use the learner’s available days and time per day to pace the work. If they want a one-off course without spaced reviews, teach it in chat with worked examples, practice questions, and a final quiz. Skip enrollment and review scheduling for that path. Saved Academy course enrollments use the review scheduler. Ask for feedback on the outline before drafting.
3. After drafting a course, lesson, deck or flashcards, have your AI app run an independent review before saving or previewing. Give the draft to a reviewer subagent if available. Otherwise do a separate review yourself. Check facts, every correct and accepted answer, wrong options, hints that give away answers, notation and language rules. Fix any problems first.
4. Connect your AI app to a study connection. A guest or signed-in learner can save, list, open, preview, and edit course drafts. Use `save_course_draft` to save the pack as YAML files. A normal full course can be saved in one request. If a save is rejected as too large, save fewer files and continue with the ID and revision from the last save. If you start with `build_from_lesson`, the new draft includes the teaching material, enough review questions, and a final assessment so `export_course` can check it. Use `delete_draft` to permanently delete a course draft or private lesson you no longer need. Saved drafts stay with the guest profile. A first sign-in keeps them.
5. Fix any issues returned by `save_course_draft` and resave with the returned ID and revision. Call `export_course` to check the draft. Fix the issues it reports, then use `preview_course` to walk through a worked example and practice questions with the author. Ask the author to try answering before you explain.
6. Publishing needs a signed-in account. If the author is still a guest, tell them the draft is saved and will carry over when they sign up, then call `sign_up`. Once signed in and reconnected, call `publish_course` with the draft id and current revision for a private preview. Ask the author to confirm making that revision and all downloadable files public. Only then repeat the call with the same id and revision and `confirmPublish` set to true. Share the returned public URL. A learner can open the link and choose **Take this course**, or give the link to an AI app with a study connection. The agent can use `get_published_course_outline` to check the entry skills, then call `enroll_published_course` when the learner is ready. Enrollment saves progress and schedules reviews for that exact version. Catalog submission is a separate approval.

## MCP course pack YAML reference

Send pack files to `save_course_draft` with paths relative to the pack root. Do not prefix them with `content/`. Authored lessons must use `version: 3` and `knowledge_points`. A `version: 1` lesson with `blocks` fails validation.

Include these files.

- `curriculum.yaml` with `schedule`, `domains`, `courses`, and `default_course`
- `notation.yaml`. For a course that does not use maths notation, set `terms: []`
- `courses/<id>.yaml`
- `concepts/<domain>.yaml`
- `lessons/<id>.yaml` for each authored topic
- `exercises/<id>.yaml` for each authored topic

`notation.yaml` is required whenever the pack has concepts. An empty `terms` list is valid.

```yaml
# curriculum.yaml
schedule: { mon: 45, tue: 45, wed: 45, thu: 45, fri: 45, sat: 120, sun: 60 }
domains:
  - { id: csharp, title: C#, description: "A first path through C#." }
courses: [csharp-basics]
default_course: csharp-basics
```

```yaml
# notation.yaml
terms: []
```

```yaml
# courses/csharp-basics.yaml
id: csharp-basics
title: C# basics
description: "A first path through C#."
units:
  - title: Basics
    concepts: [csharp-variables]
```

```yaml
# concepts/csharp.yaml
domain: csharp
concepts:
  - id: csharp-variables
    title: Variables
    description: "Store a value under a name and read it back."
    difficulty: 1
    est_minutes: 20
    goal_weight: 1
    dimensions: [conceptual]
    prereqs: []
    related: []
    objectives:
      - { text: "Declare a variable and read its value.", dimension: conceptual }
    projects: []
    sources: []
    status: authored
```

On a concept, `prereqs` is an optional array of objects and defaults to `[]`. Each object requires `id`, a concept ID string in kebab-case. The optional `strength` string must be `hard` or `soft` and defaults to `hard`. No other fields are allowed. A bare ID string is invalid.

On a concept, `related` is an array of concept ID strings (`string[]`). Use `[other-concept-id]` for one link or `[]` for none. Objects are invalid.

For example, a topic on reassignment could require variables and recommend expressions. Both prerequisites and the related topic must exist in the pack.

```yaml
prereqs:
  - id: csharp-variables
  - id: csharp-expressions
    strength: soft
related: [csharp-constants]
```

**A knowledge-point title must not contain `$`.** Use plain text such as `Exponential growth` for `knowledge_points[].title`. Put formulas in `explain` or `worked`.

A lesson needs `objective`, `where_this_fits` with 30 to 130 words, 1 to 4 `knowledge_points`, a `final` explain exercise, and a `summary` that contains a line starting with `**Next:**`. Each knowledge point needs `title`, `explain`, a `worked` example, and at least 3 `problems`. The first problem must be a conceptual multiple-choice question with `role: basics`.

```yaml
# lessons/csharp-variables.yaml
concept: csharp-variables
version: 3
objective: "Declare a variable, assign a value, and read it back."
where_this_fits: |
  A variable stores a value under a name so later lines can reuse it. Beginners often copy the same number into many places, then miss one when the value changes. Naming the value once keeps the program consistent and prepares you to pass that value into a function. This lesson shows how to declare a variable, assign a value, and read it back.
knowledge_points:
  - id: csharp-declare-variable
    title: Name a value
    explain: "A variable is a named box. You put a value in, then read that name later."
    worked: "Write int apples = 3; then print apples. The program shows 3 because the name still holds that value."
    problems:
      - csharp-variables-basics
      - csharp-variables-why-name
      - csharp-variables-read
      - csharp-variables-update
      - csharp-variables-reuse
final: csharp-variables-explain
summary: |
  A variable stores a value under a name so later lines can reuse it.
  **Next:** Practice declaring variables, then continue to the next lesson.
```

Each knowledge point needs one `lesson_only` self-explanation question about its worked example. That question does not count toward reviews. Each dimension listed on an authored concept needs at least 5 review questions. Those questions use role `review`, `core`, `practice`, `transfer`, or `basics`, and they are not `lesson_only` and not templates. The lesson `final` is type `explain` with role `core`, and it must not appear in a knowledge point `problems` list. The exercise sample below is only the first two questions. Add the remaining review questions, the other knowledge-point problems, and the final explain exercise before export.

```yaml
# exercises/csharp-variables.yaml
concept: csharp-variables
exercises:
  - id: csharp-variables-basics
    dimension: conceptual
    type: mc
    role: basics
    difficulty: 1
    est_minutes: 1
    prompt: "What does a variable store?"
    hints: []
    solution: "It stores a value under a name."
    options:
      - { id: a, text: "A value under a name", correct: true, feedback: "Later lines read that name." }
      - { id: b, text: "Only the file name", correct: false, feedback: "The file name is not the stored value.", category: misunderstood_definition }
  - id: csharp-variables-why-name
    dimension: conceptual
    type: mc
    role: practice
    lesson_only: true
    difficulty: 1
    est_minutes: 1
    prompt: "In the worked example, why print apples instead of typing 3 again?"
    hints: []
    solution: "The name still holds the stored value, so the print uses the same 3."
    options:
      - { id: a, text: "The name still holds the stored value", correct: true, feedback: "Printing the name reads the value that was assigned." }
      - { id: b, text: "Print can only show names", correct: false, feedback: "Print can show a number directly. The name is used so the stored value stays in one place.", category: incorrect_reasoning }
```

Write negative numbers in maths, such as `$-1$`. Do not write `-1` in plain text in a multiple-choice option. Inline code and fenced code are ignored by that check, so `return -1;` is fine. Wrap maths such as `x_1` in `$…$`. Keep the rest of the field list in the content format notes that follow.

## Extend an existing course through MCP

A request like “Can we extend this course to cover harmonic drives?” is enough to start planning.

1. Read the course with `get_course_extension_context`. Use the current conversation or lesson to identify the course, and check `get_course_progress` if needed. Ask which course only if the target is still unclear.
2. Use the course scope and prerequisite graph to work out where the topic fits. If an existing lesson already covers the topic, point it out and offer a follow-up on what is missing. If it seems out of scope, briefly explain why and ask whether to include it anyway or study it separately. If the course is missing a prerequisite or covers it too lightly, ask whether the learner already knows it or wants a short lesson on it. Reuse what the learner has already told you. Check course progress when it can answer a question about a topic already in the course.
3. Show the proposed additions in order, with their proposed unit and placement. Identify prerequisites already covered in the course, prerequisites the learner says they know, and prerequisite lessons you propose to add. Let the learner remove, replace or reorder topics. If removing one leaves a gap, offer to assume that knowledge if they have it, or narrow the new lesson to what they can study with their current background. Wait until they agree to the resulting plan.
4. Generate the new course topics and prerequisite edges from the agreed outline, along with the lessons, questions, final assessments and citations. Reuse existing topics as prerequisites where appropriate. If the learner knows a prerequisite that is outside the course, mention the assumed knowledge in the lesson. Guests can plan additions. To save them, ask guests to sign in and reconnect. Only for a signed-in learner, call `extend_course` with the `courseVersion` from the inspected map. If it has changed, inspect the new map and compare it with the agreed plan. Show any meaningful changes to topics, prerequisites or placement and get approval before retrying. After saving, show the part of the course map that changed.
5. For one-off study, teach in chat with an explanation, practice and a quiz. Saved additions use spaced review. If a new prerequisite or refresher fits before a lesson the learner already completed, offer it as optional practice and preserve their existing completion.

## Build with a local course pack

Replace the subject and outcome in this example. Include any notes or readings you want the course to use.

> Help me build an Open Academy course on photography for beginners. By the end, I want someone to be able to choose a shutter speed for a moving subject. Follow the Open Academy course guide. Show me the topic outline, then build one lesson with a worked example and practice questions so I can try it.

Give your assistant the [plain Markdown guide](https://raw.githubusercontent.com/Jonathanvwersch/open-academy/main/docs/first-course.md). It can follow the commands below from the Open Academy checkout. Each new pack contains an `AGENTS.md` with instructions, sample YAML and the skills for writing lessons and checking questions. Read that file before editing the pack.

The agent follows the pack’s `create-course` skill. It asks about the learner’s goal and starting knowledge, has another agent check the prerequisites, and shows you the outline. After the outline check-in it writes each unit and assigns independent reviews of the source claims and answers. A final reviewer checks the learning outcomes and the results of the whole-course simulation. These reviews use the authoring host’s subagents or separate AI sessions. The handoff identifies any reviews still pending.

Create the pack, open its folder in your coding assistant, describe the course, then preview it with `academy dev`. Give the assistant two concrete examples, showing what the learner can already do and a task they should be able to do afterwards.

## 1. Create a pack

Use Node 24 and pnpm 12.16.1. From a fresh checkout, install the project's dependencies once.

```sh
git clone https://github.com/Jonathanvwersch/open-academy.git
cd open-academy
pnpm bootstrap
```

Choose a new folder for your course. This example uses organic chemistry.

```sh
pnpm academy init ~/courses/organic-chemistry --title "Organic chemistry"
```

The new folder contains one course with a placeholder topic. Check it before adding material.

```sh
pnpm academy check ~/courses/organic-chemistry
```

Keep running `pnpm academy` from the checkout. The examples below use `P` for the new pack's path.

## 2. Plan the topics

A topic is one idea you can teach in 10-20 minutes and test with a few questions. Each topic lists the topics it needs first. Before you write any lessons, work out the topics and the order they go in. The lessons are easy to rewrite later, but a wrong graph is much harder to fix.

```sh
P=~/courses/organic-chemistry
pnpm academy new topic functional-groups --pack $P --title "Functional groups" --course organic-chemistry-basics --unit 1
pnpm academy new topic alkanes --pack $P --title "Alkanes" --requires functional-groups --course organic-chemistry-basics --unit 1
```

`academy new course` adds another course and its units. Run `academy check` after each change.

## 3. Add your sources (optional)

You can start with just a subject or a list of things to cover and ask the agent to research it. You can also supply pasted notes, links, slides or a textbook. Say “use only my notes” for a course bounded by that material, or ask the agent to fill gaps with cited research. To register a local file, run these commands.

```sh
pnpm academy sources add ~/Downloads/lecture-3.pdf --pack $P --title "Lecture 3: Alkanes"
pnpm academy sources list --pack $P
```

Files are copied into `sources/`, which is ignored by git, and listed in `sources/index.yaml`. A lesson lists the sources it was written from like this.

```yaml
sources:
  - { source: lecture-3, section: "Slides 4-12" }
```

Set `grounded: true` in `curriculum.yaml`, and `academy check` will then fail on any lesson that doesn't cite a source.

## 4. Write a lesson

```sh
pnpm academy new lesson functional-groups --pack $P
```

This writes a lesson file and a question file with `TODO`s in them. `academy check` lists each `TODO` until it's filled in. A lesson is a short recap, a definition, a few steps that each have an explanation, a worked example and questions, and then a quiz. `.agents/skills/write-lesson/SKILL.md` describes the format and the house style in full. [Content format](CONTENT_FORMAT.md) lists every field.

## 5. Check the course

Run `pnpm academy check "$P"` after writing the lesson. Look for at least one lesson and its questions in the counts. Work through a question yourself and check its answer against your source. The pack's `AGENTS.md` lists the review instructions for your version of the engine.

After each topic's questions are done, use `.agents/skills/set-weights/SKILL.md` to score how much they practise each prerequisite. A separate agent or session works out its own scores before comparing with the writer. Once the two passes agree on which steps each question uses, record the weights. Before shipping, combine the reviewed uses files for the whole pack and verify them.

```sh
pnpm academy weights verify "$P/uses.yaml" --pack "$P"
```

## 6. Try the lesson

With Docker running, start the app from the checkout.

```sh
pnpm academy dev "$P"
```

Open the localhost address printed by Vite and start the course from Learn. Restart the preview after editing the pack. When you're ready to share it, follow the [self-hosting guide](self-hosting.md).

## Author through your AI

Connect your AI to the learner site's `/api/mcp/study` endpoint. You can connect as a guest or sign in, then approve the app’s connection. A guest can save course drafts. Publishing needs a signed-in account, and a first sign-in keeps those drafts. Ask it to read `academy://guides/build-a-course`, or call `read_course_authoring_guide` if the client cannot read MCP resources, and agree on entry skills and outcomes with you.

Use `save_course_draft` to create a draft or update individual content files. A normal full course can be saved in one request. If a save is rejected as too large, save fewer files and continue with the ID and revision from the last save. File paths start at the content directory. Use the ID and revision returned by the last save when making edits. Use `open_draft` to reopen the source, `delete_draft` to permanently delete a course draft or private lesson, and `export_course` to validate a course draft and retrieve the portable files. Write those files under `content/` to preview or simulate the pack locally. Signed-in authors can publish directly through MCP with `publish_course`. Confirm the exact revision and public file access first. Retries reuse that release. Only if the author separately requests catalog review, pass the returned id and version to `submit_course_to_catalog`.

To turn a saved private lesson into a course, use `build_from_lesson`. It copies the teaching material and questions into a new draft, adds review questions when the lesson has fewer than five, and includes a final assessment. Then call `export_course` to check the draft.

For a quick study session, tell your AI the topic and how much time you have. Before teaching, it breaks the topic into a few sub-skills, asks 3 to 5 questions from easy to hard, and shows a 0–5 skill map. You can then take a full course or learn the weakest sub-skills in chat, starting with an explanation and a worked example. You can ask it to save the material as a standalone private lesson with `save_private_lesson` and reopen it later with `open_draft`. The saved lesson keeps the skill map. If you want future reviews, have it record your answers with `answer_private_lesson`, which schedules review. Use `list_drafts` to find those reviews.
