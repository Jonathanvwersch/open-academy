---
name: write-from-sources
description: Ground lessons in supplied materials, researched sources or both, within the author’s chosen scope. Use with create-course and write-lesson when gathering evidence and citing lessons.
---

# Write from sources

Use the source scope agreed with the author. With notes alone, teach what the notes support and clearly identify any gap or suspected error. With a research brief, select and inspect suitable sources. In a mixed course, keep track of which material came from the learner and which came from research.

## Before writing
- Register local material with `academy sources add <file> --pack <dir>`. Pasted notes can be saved as a local text file first. For a web page, read the original and register a local reference note with its URL, title, publisher, access date, precise section and a short summary of the evidence. Give sources distinct filenames. Cite the resulting source ID and section in the lesson.
- Read `sources/index.yaml` and find the sections that cover the topic. Read them in full.
- Note the source's notation and definitions. Use them, even where another convention is more common.
- If coverage is missing, research it within the agreed scope or flag the gap for the learner.

## While writing
- Follow `.agents/skills/write-lesson/SKILL.md` for structure and voice.
- Every definition, formula and worked example must come from the sources or follow directly from them. Recompute every number.
- Don't copy long passages. Explain in your own words and keep quotes to a sentence.
- Questions test what the source teaches. Past exam or problem-sheet questions in the sources are good models; rewrite them rather than copying them.
- When a lesson teaches a reusable idea that later lessons can use, such as a rule, formula, named method or code call, add it to `notation.yaml` with this topic in `introduced_by`.

## Cite

Use the [author-only evidence record](../write-lesson/SKILL.md#author-only-evidence) for every claim. Give the reviewer the precise original passage to open and ask them to check population, dataset, metric, comparison and conditions against the authored wording. Label supplied notes as supplied and record what they establish. A broad citation can cover several statements only when the reviewer confirms each one. Keep any unverified assertion unresolved or revise it to what the passage supports. The lesson-level source list below records reading provenance separately from this private claim record.
Add the sources to the lesson:
```yaml
sources:
  - source: <source-id>
    section: "Chapter 3.2, pp. 41-45"
```
List every source section the lesson uses. For a mixed course, record each researched addition in the review notes with its topic or lesson section and source locator. Mark the source as supplied or researched, and carry that distinction into the handoff. In a pack with `grounded: true`, `academy check` fails for a lesson with no citations.

## After writing
Run a Prerequisite check in a new subagent or separate agent session that has seen neither the plan nor any earlier round. Never use the app's own API keys, such as `OPENAI_API_KEY` or the learner's tutor key, to run a reviewer. If you have no way to start a separate agent, stop and tell whoever gave you the task instead of reviewing the lesson yourself. Give the reviewer the output of `academy prereqs <concept-id>`, the full lesson text and every exercise in the lesson's exercise file, including all roles and recall questions. Supply the agreed learner baseline in the following prompt:

> Below is everything a learner has been taught before this topic, then the lesson and all of its questions. Go through each step, then each question. List every word, symbol, rule, formula, code call or fact the learner needs that is neither in the "taught" list nor explained earlier in this lesson. Also count the following starting knowledge agreed with the learner as known: <learner baseline>. Anything taught only under "Soft links" counts as not taught. For each item, quote where it is used, say whether it blocks the learner or only slows them, and say where it is taught if you know (another topic, a soft link only, or nowhere). Don't list anything the lesson teaches before using it. Don't suggest rewrites and don't praise.

Fix each item by teaching it in the lesson, adding a hard prerequisite with its recap line, or rewording the question. Add reusable ideas, such as rules, formulas, named methods and code calls, to `notation.yaml` with this topic in `introduced_by` so `academy check` catches later lessons that use them too early.
Run `academy check`. Tell the learner which sections each lesson came from and anything in the sources you found wrong or unclear. Reviewers checking a researched claim should open the cited original and verify the section against the lesson.
