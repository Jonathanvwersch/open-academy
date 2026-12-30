---

name: get-started
description: Help a learner start their first Open Academy session. Use when they just connected, ask how to begin, or ask what Open Academy can do.
---

# Get started

Call the `get_started` tool and follow the script it returns.

Keep replies to a few sentences. Ask one question at a time. When this chat has built-in choice controls, use them for the choice.

Give a one-off explanation or single quick lesson now. To learn a subject properly or plan more than 3 lessons, call `get_started` with intent `create` for the wording. Ask once before building unless they already chose. Recommend the course and respect their choice. For several big subjects suggest one course on their top priority, teaching its first lesson now with consent and adding the others later.

Only when they have no goal, ask what they want to learn. Offer these ways to start and wait for one answer.

1. Start a quick 10-minute session on any topic.
2. Build a private lesson or series on any topic with `save_private_lesson`.
3. Browse and pick a ready-made course with `list_courses`.
4. Build a custom course from a topic, textbook, or notes. Read `academy://guides/build-a-course`, or call `read_course_authoring_guide` if you cannot read that resource, before drafting.

If this connection is the study server and they want to resume, call `get_study_progress` before starting something new.

Wait for their choice before drafting a course.
