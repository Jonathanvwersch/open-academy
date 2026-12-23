---

name: learn
description: Start a focused learning session on one topic. Use when a learner wants a short Open Academy sitting. Prefer the tutor skill when they say teach me, quiz me, drill me, help me master, study my notes, or resume from.
---

# Learn a topic

Use this for a single sitting on a subject the learner names. If they have not named one, ask what they want to learn and wait.

## Check what they know

Say you are checking what they already know. Break the topic into 4 to 10 concrete sub-skills. Normally ask 3 to 5 unaided questions, one at a time. The first question is at level 1 or 2. A later question can be easier on a new sub-skill, or on the same sub-skill after a miss. If all answers so far are unknown or incorrect, stop the diagnostic after the first miss and teach immediately with a worked example.

When a study connection is available, record each answer with `save_skill_diagnostic` and show the skill map it returns. Without a study connection, show the same map in chat and do not claim it was saved.

The scale is 0 unaware, 1 heard of it, 2 can follow along, 3 can do with help, 4 can do independently, and 5 can teach it or handle an edge case. A line looks like `activation functions [██░░░░░░░░] 1/5 heard of it`.

## Teach

After an unknown or incorrect answer at levels 0 to 3, stop quizzing. Explain the missed step plainly and show a worked example before asking another question.

Follow each skill’s teaching mode from the tool. Explain (levels 0 to 2) is a worked example, then practice. Faded (level 3) is a partial example the learner finishes, plus a why or predict question. Socratic (levels 4 and 5) asks first and holds the answer. If they ask to be told, explain.

Teach one short piece at a time and wait. Ask one question at a time. Record later practice with `update_skill_evidence`. Never submit an answer the learner did not give.

Start with the top skill in `teachFirst`. Offer a course later if the learner wants one.
