# Build your own course

A course pack is a folder of topics, lessons and practice questions. You can write it yourself or give this guide to a coding assistant that can edit files and run commands.

## Start with your AI

Replace the subject and outcome in this example. Include any notes or readings you want the course to use.

> Help me build an Open Academy course on photography for beginners. By the end, I want someone to be able to choose a shutter speed for a moving subject. Follow the Open Academy course guide. Show me the topic outline, then build one lesson with a worked example and practice questions so I can try it.

Give your assistant the [plain Markdown guide](https://raw.githubusercontent.com/Jonathanvwersch/open-academy/main/docs/first-course.md). It can follow the commands below from the Open Academy checkout. Each new pack contains an `AGENTS.md` with instructions, sample YAML and the skills for writing lessons and checking questions. Read that file before editing the pack.

The agent follows the pack’s `create-course` skill. It asks about the learner’s goal and starting knowledge, has another agent check the prerequisites, and shows you the outline. After the outline check-in it writes each unit and assigns independent reviews of the source claims and answers. A final reviewer checks the learning outcomes and the results of the whole-course simulation. These reviews use the authoring host’s subagents or separate AI sessions. The handoff identifies any reviews still pending.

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

You can start with just a subject or a list of things to cover and ask the agent to research it. You can also supply pasted notes, links, slides or a textbook. Say “use only my notes” for a course bounded by that material, or ask the agent to fill gaps with cited research. To register a local file:

```sh
pnpm academy sources add ~/Downloads/lecture-3.pdf --pack $P --title "Lecture 3: Alkanes"
pnpm academy sources list --pack $P
```

Files are copied into `sources/`, which is ignored by git, and listed in `sources/index.yaml`. A lesson lists the sources it was written from:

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

After each topic's questions are done, use `.agents/skills/set-weights/SKILL.md` to score how much they practise each prerequisite. A separate agent or session works out its own scores before comparing with the writer. Once the two passes agree on which steps each question uses, record the weights. Before shipping, combine the reviewed uses files for the whole pack and verify them:

```sh
pnpm academy weights verify "$P/uses.yaml" --pack "$P"
```

## 6. Try the lesson

With Docker running, start the app from the checkout.

```sh
pnpm academy dev "$P"
```

Open the localhost address printed by Vite and start the course from Learn. Restart the preview after editing the pack. When you're ready to share it, follow the [self-hosting guide](self-hosting.md).
