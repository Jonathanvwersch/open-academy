# How Open Academy fits together

Open Academy is a free, open-source engine for building interactive courses on any subject. People come to **learn something** or **build something others can take**. Learning can take ten minutes or span a six-course curriculum. The browser and a learner’s own AI are two places to do the work.

The aim is to build the best way to learn with AI. Start with what the learner wants to be able to do and what they can already do. Their AI can explain an idea in different ways. Academy gives them a chance to try it independently, remembers the result and brings it back for review. A useful measure of success is whether they can solve a fresh problem later without help.

## What counts as a course?

- **Topic.** What you want to learn, such as dot products.
- **Lesson.** One teaching experience with a specific outcome, such as calculating a dot product and interpreting its sign. It can stand alone.
- **Course.** One or more lessons that take someone from a stated starting point to an outcome. A course can be one lesson long.
- **Curriculum.** A collection of courses. AI Academy is Open Academy’s first curriculum, with six courses in artificial intelligence.

```mermaid
flowchart TD
    Person[Website or connected AI] --> Learn[Learn something]
    Person --> Build[Build a course]
    Learn --> Topic[Choose a topic]
    Learn --> Course[Follow a course]
    Topic --> Lesson[Take a published lesson]
    Topic -. No match and learner agrees .-> Draft[Try a private AI-drafted lesson]
    Course --> Entry[See assumed skills and choose a starting point]
    Entry --> Lesson
    Lesson --> Practice[Answer and get feedback]
    Draft --> Practice
    Practice --> Evidence[Save evidence for this topic]
    Evidence --> Review[Review later or use in a course]
    Draft -. Author chooses to share .-> Build
    Build --> Pack[Preview and check a course pack]
    Pack --> Share[Export or release]
```

## Learn one topic

> “Teach me dot products. I have ten minutes.”

Find a published lesson that fits the request. If the learner only wants an explanation, give it. If they want to study the topic, first ask 3 to 5 easy-to-hard questions across its sub-skills and show a 0–5 skill map. Then either build a course or teach the weakest sub-skills in chat: explanation, worked example, practice, and a short quiz. A wrong practice answer gets one “why” or “what happens next” question, then an explanation. If they want practice on a known lesson, show a worked example, ask a question, wait for their answer and give feedback. The learner can finish there.

If the library has no match, offer “Want a short lesson on that now?” The learner’s AI can draft a private lesson and identifies it as freshly generated. Let the learner try it and save it for review. Designing a syllabus is a choice they can make later.

## Before you start a course

Each course should say what it assumes and what it teaches. On the syllabus, show a short “Before you start” section in terms of things the learner can do. For Mathematics for Machine Learning, a proposed example is “You should be comfortable working with fractions and negative numbers and substituting values into a formula. We introduce vectors in the first lesson.” An author should check the final wording against the coursework.

Authors can link an entry skill to an existing topic or describe knowledge gained elsewhere. The web app and AI should use the same description. Let a learner start immediately, use existing evidence where available, or offer one relevant question if they are unsure. If a gap appears, offer a focused refresher and a way back. Placement serves a different question: where inside the course should this learner begin?

Topic prerequisites and placement already exist in the engine. Each course now exposes its entry skills and outcomes to both the syllabus and the AI.

## Follow a course

> “I want to learn machine learning. Where should I start?”

From Courses, open AI Academy to see the six-course syllabus. Start the first lesson opens Learn with the first course ready. A returning learner resumes their plan. Someone with prior knowledge can choose a course or take a placement check.

During study, Academy chooses the next lesson or due review and records the learner’s responses. Courses can also include quizzes, readings and projects. After placement, and on the progress view, each gauged topic uses the same 0–5 skill map as a quick session. A timed quiz shows its allowance and waits for “I’m ready.” Academy timestamps incoming answers and keeps the same deadline when the learner reconnects.

## Keep what you learn

> “I studied this last week. Does it count here?”

Record practice against the topic and the skill the question assessed. Reading an explanation, answering correctly with a hint and answering independently provide different evidence. The learner’s plan can use that evidence to decide what to teach or review next.

In the proposed flow, a learner who practised calculating dot products can join a later course and pick up with interpreting the result if that skill is still new. Reuse evidence when the learning objectives match. For an uncertain match, use a short check. Review scheduling follows the learner and topic across lessons on the same Academy host.

## Return in the browser or your own AI

> “Save this and ask me again next week.”

Public reading is anonymous. Browser study starts with a guest profile. After the first completed lesson, offer Save my progress with Google for cross-device recovery. An ordinary demo guest expires after the configured period, 24 hours by default. A valid study connection can keep a guest profile active. When a Google account already has work, the learner chooses which profile to continue.

The product should present one Open Academy connection. Today MCP has an anonymous library endpoint and a learner-authorized study endpoint that also includes the library. Browser consent links the AI to a specific learner. Both interfaces use Academy’s grading and progress. The learner can disconnect the AI. Their AI provider supplies the model.

## Build and share

> “I want someone else to be able to take this.”

A course may start with a lesson the author just tried. Agree on the starting skills, what the course itself will teach and what the learner should be able to do at the end. One lesson can meet that outcome. For a larger goal, agree on the outline and prerequisites, try one complete lesson, then write the rest.

Today a coding assistant and the CLI can build, validate, simulate and preview a portable course pack. Authors review sources and answers and can share the files or self-host. The hosted flow includes private drafts, separate permission to edit, and export using the same format. Preview attempts stay separate from real study. Releasing a version and featuring it in the public catalog are deliberate, separate decisions.

## Where things live

- **Home.** Explain Open Academy. Keep Explore AI Academy and Build your own course as the launch actions.
- **Courses.** List available offerings. AI Academy opens its syllabus.
- **AI Academy.** Show what the six courses cover and where to start.
- **How it works.** Explain prerequisites, worked examples, practice and spaced review.
- **Learn.** Open the next activity. This is also where a learner can ask for a specific topic and revisit saved standalone lessons.
- **Build.** Open the authoring guide. Authors can edit drafts through their connected AI and reopen saved work in Learn.

Course packs hold the material and assessments. Each learner host holds its own study records. For hosted authoring, give topics stable identities across versions and keep independent packs distinct. Today the engine uses topic IDs within a host. Matching a generated lesson to a published course requires an explicit mapping or a check of what the learner knows.

## Programmatic access

Use `get_course_progress` to see every course, including paused and unstarted courses. Pass a course ID for unit and topic progress, including the 0–5 skill map when a topic has a demonstrated level. `get_study_progress` exposes the study plan, week, map, reviews, settings, and the skill map. `read_skill_map` reads a saved diagnostic or a course. The browser and MCP both save through the learning engine. A change to one day’s study minutes leaves the other six days intact. A learner can adjust future quiz allowances, pause or resume a course and change study focus in chat.

The learner gives account and connection permissions in their browser. Author permission is separate for each connected app. Public Google sign-in and remote cloud clients require the deployment's client ID and HTTPS learner origin.
