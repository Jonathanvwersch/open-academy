# Open Academy

Open Academy is a free, open-source learning engine for courses and flashcard decks. [Connect it to your AI](https://openacademy.dev/#connect) to study any subject or build your own course. You can also take courses in your browser.

Your own AI does the teaching in chat. Open Academy keeps track of your answers and progress, and schedules reviews so you remember what you learned.

[![Claude Connectors Directory](https://img.shields.io/badge/Claude-Connectors%20Directory-D97757?style=flat)](https://claude.ai/directory/connectors/open-academy)
[![Add to Cursor](https://img.shields.io/badge/Add%20to-Cursor-000000?style=flat)](https://cursor.com/install-mcp?name=open-academy&config=eyJ1cmwiOiJodHRwczovL2FwcC5vcGVuYWNhZGVteS5kZXYvYXBpL21jcC9zdHVkeSJ9)
[![Install in VS Code](https://img.shields.io/badge/Install%20in-VS%20Code-0098FF?style=flat)](https://vscode.dev/redirect/mcp/install?name=open-academy&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapp.openacademy.dev%2Fapi%2Fmcp%2Fstudy%22%7D)
[![Jonathanvwersch/open-academy MCP server](https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy)
[![Official MCP Registry](https://img.shields.io/badge/Official-MCP%20Registry-000000?style=flat)](https://registry.modelcontextprotocol.io/?q=io.github.Jonathanvwersch/open-academy)

## How it works

1. **Connect your AI.** Add Open Academy in Claude, Cursor, VS Code or another AI app that supports MCP. You can start as a guest or sign in with Google.
2. **Pick what to learn.** Name a topic, and your AI gives you a short explanation and a first question. Or ask it to find a course or flashcard deck. Searching covers courses, lessons and decks, and understands names like Español as well as Spanish.
3. **Learn in short sessions.** Work through a short lesson and answer questions, or practice a few flashcards in the same chat.
4. **Come back for reviews.** Open Academy schedules reviews as you study. When you return, your AI tells you what's due. You can pause reviews whenever you like.
5. **Build and share your own course.** Tell your AI what you want to learn and what you already know. Keep the course private, or publish a link so others can use it.

![The learner study plan](docs/images/home.png)

## Start learning

- **Claude.** Add Open Academy from the [Claude Connectors Directory](https://claude.ai/directory/connectors/open-academy) and approve the connection.
- **Other AI apps.** Follow the steps in [Study in AI Chat](https://openacademy.dev/docs). Claude Code and Cursor users can also add the [tutor skill](https://openacademy.dev/skills/tutor/SKILL.md).
- **Try AI Academy in your browser.** Start Machine Learning Foundations as a guest in the [browser demo](https://app.openacademy.dev/demo). The web app is for courses and their reviews. Flashcard decks are only available through your AI app.

## Flashcard decks

There are [25 language decks](content/decks) for English speakers, including Spanish, Japanese, Arabic and Brazilian Portuguese. Each deck has 1,100 cards covering A1, A2 and B1. You can start at the level you choose and focus on situations like travel, shopping or ordering food.

Some cards ask what a word means, some ask you to fill in a blank, and others ask you to come up with the word yourself. Cards you've answered come back for review based on how well you remembered them.

- **Start as a guest.** Ask your AI to list the flashcard decks and pick one to start. Sign in with Google before your guest session expires and your progress carries over to your account.
- **Make your own cards.** Ask your AI to save words, phrases or facts as a custom deck.
- **Use Anki.** Sign in and ask your AI to export a deck, then import the file into Anki.

## Build your own course

Connect your AI and tell it what you want to learn. You can give it your notes, slides, links or a textbook, or just name a subject. Guests can save drafts too. If you only need one lesson, your AI can save that as a private lesson instead.

When you save a course draft, Open Academy checks its structure and tests how its answers are graded. Your AI is also asked to do a separate review, checking the facts, answers and hints for mistakes.

To publish, sign in and reconnect, preview the course, and confirm in chat. Anyone with the resulting link can open the public course page and download the course files. Publishing doesn't add the course to the catalog. If you'd like it listed there, ask your AI to request a catalog review.

To build a course with local files, see the [course pack guide](docs/first-course.md).

## How the engine works

**Knowledge graph.** Each topic lists the topics it needs first. A topic unlocks only when all of its required prerequisites are done, all the way down the graph. Topics also record which earlier topics they practise implicitly, with a weight for each.

**Placement.** A new learner can take a short diagnostic. Topics they show they know count as done, and the topics those depend on get credit too. If the learner then struggles with a topic they placed out of, the engine can take that credit back and send them to the lesson.

**Lessons.** A lesson is a few short steps. Each step has an explanation, a worked example and questions. A learner who fails a step twice gets a review of that step's key prerequisites before trying again.

**Reviews.** Every completed topic gets review cards scheduled with [FSRS](https://github.com/open-spaced-repetition/ts-fsrs). When a learner passes a review of an advanced topic, the simpler topics it uses get partial review credit as well (Math Academy calls this FIRe). This keeps the number of reviews manageable as a course grows.

**Mastery.** Finishing a topic gives baseline mastery. Full mastery comes later, once every review card for that topic has built up months of memory.

**Daily plan.** Each day the engine picks reviews, new lessons, mixed quizzes and multistep problems to fit the learner's study time. It teaches core topics before supplemental ones, spreads new topics across subjects, and keeps easily confused topics apart.

**XP and streaks.** Activities earn XP based on their planned time and score, with a bonus for a perfect score and a penalty for rushing through wrong answers.

**Simulator.** A built-in learner simulator runs whole courses with different kinds of learners and checks the schedule for problems. We check engine changes against its reports.

[How the engine works](packages/engine/HOW-IT-WORKS.md) covers every rule in detail and says which come from Math Academy and which numbers are our own.

## Using the engine

The engine lives in [`packages/engine`](packages/engine) as `@open-academy/engine`. It has no database, web server or AI provider built in. Your app supplies storage by implementing one store interface, and can supply a grader for written answers.

```js
import { createEngine, memoryStore, parseCourses } from '@open-academy/engine';

// files maps each YAML path in a course pack to its text
const engine = createEngine({ content: async () => parseCourses(files), store: memoryStore() });
const learner = engine.learner({
  id: 'learner-1',
  timeZone: 'UTC',
  now: () => new Date(),
  random: Math.random,
});

const today = await learner.today();
```

The [engine README](packages/engine/README.md) lists the entry points, the store and grading hooks, and the `academy` CLI.

## What's included

| Path              | What's there                                                                  |
| ----------------- | ----------------------------------------------------------------------------- |
| `packages/engine` | The engine, the `academy` CLI and the learner simulator                       |
| `apps/api`        | The API for sign-in, study records, the MCP connector and the optional tutor  |
| `apps/web`        | The React learner app and public website                                      |
| `content`         | AI courses from maths to LLMs and reinforcement learning, plus language decks |
| `labs`            | Starter code and tests for the course's programming projects                  |
| `packages/shared` | Small helpers shared by the two apps                                          |

The sample app adds an optional AI tutor next to every lesson if you set an OpenAI API key. The tutor gives hints while you work on a question and walks through the solution once you've answered. Grading is done by code.

### AI Academy

AI Academy is a free six-course curriculum in artificial intelligence.

- **Mathematics for Machine Learning.** Vectors, matrices, eigenvalues and SVD, derivatives and gradients, probability, maximum likelihood, entropy.
- **Machine Learning Foundations.** Linear and logistic regression, loss functions, gradient descent, softmax, evaluation.
- **Deep Learning.** Neural networks, backpropagation, automatic differentiation, Adam, normalization, regularization, convolutional networks, autoencoders.
- **Transformers and LLMs.** Tokenization, attention, transformer blocks, pretraining, fine-tuning, LoRA, RLHF, DPO, evaluation.
- **LLM Inference.** Prefill and decode, GPUs, KV cache, fast attention, quantisation, speculative decoding, serving.
- **Reinforcement Learning.** Markov decision processes, Bellman equations, Q-learning, policy gradients, PPO, reward design

![A course page](docs/images/course.png)

## Run it locally

You need Node 24, pnpm 12.16.1 and Docker.

```sh
git clone https://github.com/Jonathanvwersch/open-academy.git
cd open-academy
pnpm bootstrap
pnpm dev
```

Then open http://localhost:5173. AI Academy loads by default. To turn on the optional tutor on this local install, set `OPENAI_API_KEY` in your environment.

To use MCP locally, start the app in demo mode.

```sh
ACADEMY_DEMO=1 ACADEMY_MCP_ORIGIN=http://localhost:5173 pnpm dev
```

Open [Study in AI Chat](http://localhost:5173/docs) for the connection steps. The optional tutor is disabled in demo mode.

![A lesson](docs/images/lesson.png)

## Build a course locally

A course pack is a folder of YAML files holding topics, lessons, questions and courses. The `academy` CLI creates a pack and checks it for mistakes.

```sh
pnpm academy init ~/courses/organic-chemistry --title "Organic chemistry"
pnpm academy dev ~/courses/organic-chemistry
```

Open the pack in Codex, Claude Code or another authoring agent and tell it what you want to learn. Try “Turn my semester’s lecture notes into a course for my exam,” “Teach me macroeconomics so I can follow the news,” or “Use my syllabus and research the topics my notes skip.” The pack’s `create-course` skill guides the conversation, shows you the outline and coordinates independent reviews of the lessons and questions.

You can supply notes, slides, readings or links. Tell the agent if you want it to use only those materials. To add a local file, run this command.

```sh
pnpm academy sources add ~/Downloads/week-3-notes.pdf --pack ~/courses/organic-chemistry
```

Your source files stay on your machine and aren't committed. The [course pack guide](docs/first-course.md) covers prerequisites, practice questions, validation and preview. AI assistants can discover the guides through the site’s root `/llms.txt`.

## Host it

- **Vercel and Neon.** [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FJonathanvwersch%2Fopen-academy&env=DATABASE_URL,GOOGLE_CLIENT_ID&envDescription=A%20Postgres%20URL%20%28Neon%20works%29%20and%20a%20Google%20Web%20client%20ID&envLink=https%3A%2F%2Fgithub.com%2FJonathanvwersch%2Fopen-academy%2Fblob%2Fmain%2Fdocs%2Fself-hosting.md)
- **Your own server.** `docker compose -f deploy/docker-compose.yml up -d`

[Self-hosting](docs/self-hosting.md) covers both. Each learner signs in with Google and has their own study history. [Public demo mode](docs/self-hosting.md#public-demo) lets visitors start as guests and save their first lesson to an account.

On a public demo, **Use your own AI** lets learners study in their own AI client over MCP. They can browse public lessons or connect their profile to answer questions, take quizzes and save reviews. Their AI provider handles the conversation. [Connector setup](docs/self-hosting.md#connect-your-own-ai)

[Architecture](docs/architecture.md) and [Content format](docs/CONTENT_FORMAT.md) go into more detail.

## License

[MIT](LICENSE)
