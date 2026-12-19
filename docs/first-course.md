# Build your own course

A course pack is a folder of topics, lessons and practice questions. You can write it yourself or give this guide to a coding assistant that can edit files and run commands.

## Build through the MCP connection

1. Read `academy://guides/build-a-course` or call `course_authoring_guide` when the client cannot read MCP resources. Agree on the learner’s goal, what they already know, how much time they can spend, and when they want to finish. Ask whether they want spaced reviews after studying. Reuse details they already gave you. If a skill diagnostic was already run, its 0–5 map is the starting knowledge. Go light on or skip sub-skills at 4 or 5, teach the weaker ones, and keep those topic links so placement does not test them again. If they ask for a short course, ask what “short” means to them.
2. Propose an outline that fits the budget, including time to practice and take a final quiz. For an hour today, pick one outcome and teach it in a single sitting. For a week, use the learner’s available days and time per day to pace the work. If they want a one-off course without spaced reviews, teach it in chat with worked examples, practice questions, and a final quiz. Skip enrollment and review scheduling for that path. Saved Academy course enrollments use the review scheduler. Ask for feedback on the outline before drafting.
3. Connect your AI app to a signed-in learner account. Use `save_course_draft` to save the pack as YAML files. A normal full course can be saved in one request. If a save is rejected as too large, save fewer files and continue with the ID and revision from the last save. If you start with `build_from_lesson`, treat the result as a scaffold. Add the missing practice, review, and final assessment material before publishing. The validation tool reports what still needs work. Use `delete_draft` to permanently delete a course draft or private lesson you no longer need.
4. Call `export_course` to check the draft. Fix the issues it reports, then use `preview_course` to walk through a worked example and practice questions with the author. Ask the author to try answering before you explain.
5. Use `publish_course` to get the private browser preview link. The author must select **Publish this version** there to create a public release with downloadable course files. A learner can open the link and choose **Take this course**, or give the link to an AI app with a study connection. The agent can use `published_course_outline` to check the entry skills, then call `enroll_published_course` when the learner is ready. Enrollment saves progress and schedules reviews for that exact version. Catalog submission is a separate approval.

## Extend an existing course through MCP

A request like “Can we extend this course to cover harmonic drives?” is enough to start planning.

1. Read the course with `course_extension_context`. Use the current conversation or lesson to identify the course, and check `course_progress` if needed. Ask which course only if the target is still unclear.
2. Use the course scope and prerequisite graph to work out where the topic fits. If an existing lesson already covers the topic, point it out and offer a follow-up on what is missing. If it seems out of scope, briefly explain why and ask whether to include it anyway or study it separately. If the course is missing a prerequisite or covers it too lightly, ask whether the learner already knows it or wants a short lesson on it. Reuse what the learner has already told you. Check course progress when it can answer a question about a topic already in the course.
3. Show the proposed additions in order, with their proposed unit and placement. Identify prerequisites already covered in the course, prerequisites the learner says they know, and prerequisite lessons you propose to add. Let the learner remove, replace or reorder topics. If removing one leaves a gap, offer to assume that knowledge if they have it, or narrow the new lesson to what they can study with their current background. Wait until they agree to the resulting plan.
4. Generate the new course topics and prerequisite edges from the agreed outline, along with the lessons, questions, final assessments and citations. Reuse existing topics as prerequisites where appropriate. If the learner knows a prerequisite that is outside the course, mention the assumed knowledge in the lesson. Use `extend_course` with the `courseVersion` from the inspected map. If it has changed, inspect the new map and compare it with the agreed plan. Show any meaningful changes to topics, prerequisites or placement and get approval before retrying. After saving, show the part of the course map that changed.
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

Connect your AI to the learner site's `/api/mcp/study` endpoint. Sign in and approve the app’s connection to your learner account. Ask it to read `academy://guides/build-a-course`, or call `course_authoring_guide` if the client cannot read MCP resources, and agree on entry skills and outcomes with you.

Use `save_course_draft` to create a draft or update individual content files. A normal full course can be saved in one request. If a save is rejected as too large, save fewer files and continue with the ID and revision from the last save. File paths start at the content directory. Use the ID and revision returned by the last save when making edits. Use `open_draft` to reopen the source, `delete_draft` to permanently delete a course draft or private lesson, and `export_course` to validate a course draft and retrieve the portable files. Write those files under `content/` to preview or simulate the pack locally. Use `publish_course` to request a preview link, then let the author approve publication in their browser. Catalog submission is a separate decision.

To turn a saved private lesson into a course, use `build_from_lesson`. It copies the teaching material and questions into a new draft. Add the final assessment and use the export validation feedback to finish it.

For a quick study session, tell your AI the topic and how much time you have. Before teaching, it breaks the topic into a few sub-skills, asks 3 to 5 questions from easy to hard, and shows a 0–5 skill map. You can then take a full course or learn the weakest sub-skills in chat, starting with an explanation and a worked example. You can ask it to save the material as a standalone private lesson with `save_private_lesson` and reopen it later with `open_draft`. The saved lesson keeps the skill map. If you want future reviews, have it record your answers with `answer_private_lesson`, which schedules review. Use `list_drafts` to find those reviews.
