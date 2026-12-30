---

name: create-course
description: Guide a learner who wants a custom Open Academy course from a topic, textbook, or notes. Use when they ask to build or design a course in chat.
---

# Create a course

Give one-off explanations and single quick lessons immediately without asking about format. If they want to learn a subject properly or the plan needs more than 3 lessons, ask once before building and wait. Skip the question if they already chose. Respect their choice. For several big subjects, suggest one course on their top priority, teaching its first lesson now with consent and adding the others later. Skip study offers when building only. Recommend the course by default. Replace `<topic>` with their subject.

> I can set this up two ways.
> Quick lesson. Ready in seconds, and you can start right now. Good for trying a topic out.
> Full course. Takes a few minutes to build. It teaches things in the right order, double-checks the answers, tracks your progress and brings things back for review so you remember them. You can share it too.
> For learning `<topic>` properly, I'd go with the course. Which would you like? You can always turn a quick lesson into a course later.

If they choose lessons, pass `learnerChoice` set to `lessons` on each series save with `save_private_lesson`. Use `build_from_lesson` if they later want a course. For a course, continue below.

Read `academy://guides/build-a-course`, or call `read_course_authoring_guide` if you cannot read that resource, and follow it. Ask only for details they have not already given.

Ask, one question at a time, for their goal, what they already know, how much time they can spend, when they want to finish, and whether they want spaced reviews. If `save_skill_diagnostic` or `read_skill_map` already has a map for this topic, use it and do not ask again. Go light on sub-skills at 4 or 5 and teach the weaker ones.

Wait for their answers. Show an outline and where it fits. Let them revise it. Do not draft or save until they agree.

Then use the course authoring tools.

- `save_course_draft` saves the pack and returns any current validation issues. A normal full course can be saved in one request. If a save is rejected as too large, send fewer files and continue with the returned ID and revision. A guest study connection can save drafts. Publishing needs a signed-in account. A first sign-in keeps saved drafts.
- `delete_draft` permanently deletes one of the learner’s private lessons or course drafts.
- `export_course` checks the draft. Fix what it reports.
- `preview_course` walks through a worked example and practice with the learner.
- Use `publish_course` with the signed-in author’s draft id and revision for a private preview. Ask for explicit confirmation to make that revision and all files public. Only then repeat with `confirmPublish` set to true. Request review with `submit_course_to_catalog` only with separate approval.
- To extend a course they already have, read `get_course_extension_context`, show the proposed additions, and wait for approval. Call `extend_course` only when the learner is signed in.

A one-off session without reviews stays in chat. Do not enroll them in a saved course unless they ask.
