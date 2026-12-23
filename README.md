# Open Academy

Open Academy is a free, open-source engine for building interactive courses on any subject using AI. Take a course in your browser or study with your own AI agent.

[![Claude Connectors Directory](https://img.shields.io/badge/Claude-Connectors%20Directory-D97757?style=flat)](https://claude.ai/directory/connectors/open-academy)
[![Add to Cursor](https://img.shields.io/badge/Add%20to-Cursor-000000?style=flat)](https://cursor.com/install-mcp?name=open-academy&config=eyJ1cmwiOiJodHRwczovL2FwcC5vcGVuYWNhZGVteS5kZXYvYXBpL21jcC9zdHVkeSJ9)
[![Install in VS Code](https://img.shields.io/badge/Install%20in-VS%20Code-0098FF?style=flat)](https://vscode.dev/redirect/mcp/install?name=open-academy&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapp.openacademy.dev%2Fapi%2Fmcp%2Fstudy%22%7D)
[![Jonathanvwersch/open-academy MCP server](https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy)
[![Official MCP Registry](https://img.shields.io/badge/Official-MCP%20Registry-000000?style=flat)](https://registry.modelcontextprotocol.io/?q=io.github.Jonathanvwersch/open-academy)

- **Try AI Academy.** Start Machine Learning Foundations as a guest, then work through short lessons, practice questions and scheduled reviews. [Open the browser demo](https://app.openacademy.dev/demo)
- **Study with your AI agent.** In Claude, add Open Academy from the [Claude Connectors Directory](https://claude.ai/directory/connectors/open-academy) and approve the connection. For other AI apps, open **Study in AI Chat**, choose your app, and approve its connection. Then ask your agent to start a lesson or pick up where you left off. Claude Code and Cursor users can also drop in the [tutor skill](https://openacademy.dev/skills/tutor/SKILL.md).
- **Build your own course.** Choose **Build your own course** from the homepage. Once connected, tell your AI what you want to learn and what you already know. Connect your AI app to your signed-in account to save a draft. Ask your agent for a publishing preview, then select **Publish this version** in your browser to create a link others can use to enroll. For local files, see the [course pack guide](docs/first-course.md).

![The learner study plan](docs/images/home.png)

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

| Path              | What's there                                                                     |
| ----------------- | -------------------------------------------------------------------------------- |
| `packages/engine` | The engine, the `academy` CLI and the learner simulator                          |
| `apps/api`        | The API for sign-in, study records, the MCP connector and the optional tutor     |
| `apps/web`        | The React learner app and public website                                         |
| `content`         | A full AI course pack, from the maths through to LLMs and reinforcement learning |
| `labs`            | Starter code and tests for the course's programming projects                     |
| `packages/shared` | Small helpers shared by the two apps                                             |

The sample app adds an optional AI tutor next to every lesson if you set an OpenAI API key. The tutor gives hints while you work on a question and walks through the solution once you've answered. Grading is done by code.

### AI Academy

AI Academy is a free six-course curriculum in artificial intelligence:

- **Mathematics for Machine Learning:** vectors, matrices, eigenvalues and SVD, derivatives and gradients, probability, maximum likelihood, entropy
- **Machine Learning Foundations:** linear and logistic regression, loss functions, gradient descent, softmax, evaluation
- **Deep Learning:** neural networks, backpropagation, automatic differentiation, Adam, normalization, regularization, convolutional networks, autoencoders
- **Transformers and LLMs:** tokenization, attention, transformer blocks, pretraining, fine-tuning, LoRA, RLHF, DPO, evaluation
- **LLM Inference:** prefill and decode, GPUs, KV cache, fast attention, quantisation, speculative decoding, serving
- **Reinforcement Learning:** Markov decision processes, Bellman equations, Q-learning, policy gradients, PPO, reward design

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

You can supply notes, slides, readings or links. Tell the agent if you want it to use only those materials. To add a local file:

```sh
pnpm academy sources add ~/Downloads/week-3-notes.pdf --pack ~/courses/organic-chemistry
```

Your source files stay on your machine and aren't committed. The [course pack guide](docs/first-course.md) covers prerequisites, practice questions, validation and preview. AI assistants can discover the guides through the site’s root `/llms.txt`.

## Host it

- **Vercel and Neon:** [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FJonathanvwersch%2Fopen-academy&env=DATABASE_URL,GOOGLE_CLIENT_ID&envDescription=A%20Postgres%20URL%20%28Neon%20works%29%20and%20a%20Google%20Web%20client%20ID&envLink=https%3A%2F%2Fgithub.com%2FJonathanvwersch%2Fopen-academy%2Fblob%2Fmain%2Fdocs%2Fself-hosting.md)
- **Your own server:** `docker compose -f deploy/docker-compose.yml up -d`

[Self-hosting](docs/self-hosting.md) covers both. Each learner signs in with Google and has their own study history. [Public demo mode](docs/self-hosting.md#public-demo) lets visitors start as guests and save their first lesson to an account.

On a public demo, **Use your own AI** lets learners study in their own AI client over MCP. They can browse public lessons or connect their profile to answer questions, take quizzes and save reviews. Their AI provider handles the conversation. [Connector setup](docs/self-hosting.md#connect-your-own-ai)

[Architecture](docs/architecture.md) and [Content format](docs/CONTENT_FORMAT.md) go into more detail.

## License

[MIT](LICENSE)
