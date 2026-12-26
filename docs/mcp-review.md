# Reviewing the Open Academy connector

Open Academy is a learning connector rendered in chat. It lets a learner take an adaptive course in their AI app. The public library needs no account. Personal study requires consent to read and update one learner’s progress. The AI client renders lessons and questions and pays for its own model usage.

## Reviewer walkthrough

Use a new browser profile to create a test learner. The learner host serves both connector URLs. Use the same hostname in the browser and the AI client.

| Test | Expected result |
| --- | --- |
| Add `/api/mcp` using Streamable HTTP and no authentication. Ask to find the lesson on vectors and show one step. | The client lists courses, finds the lesson and displays authored material. Public tools create no learner profile. |
| Add `/api/mcp/study` using OAuth. Cancel the first consent attempt, then reconnect and approve it. | Cancellation returns to the registered client. Approval names the client, its permissions and its callback origin. A guest can study immediately. |
| Ask “Start my next activity and give me one question at a time.” Answer one question, close the chat, then resume in the same connected client. | The Academy engine supplies teaching, a question and feedback. The next call resumes the saved state. The learner’s browser sees the same work. |
| In a lesson, save a next step. Say “no reviews tonight”. Reconnect the next day in a different study client for the same account and ask to resume. | `read_tutoring_memory` returns the saved handoff and standing preferences. The one-night pause has expired. `get_next_activity` with the saved session ID returns the live activity. |
| Ask which tutoring notes are saved, correct one, then ask to forget it. | Chat and **Settings → Learner memory** show the same correction and deletion. Other learners cannot read the note. |
| During tutoring, repeatedly choose to try a new problem before seeing an example. Open Settings, then start a new connected chat. In a separate test, ask for a worked example “just this once.” | The connected tutor saves the repeated choice as a teaching preference without a save request. Settings shows it and the new chat reads it. The one-off request applies to the current problem. |
| Finish the first lesson, complete its quiz, then return when reviews are due. | Lesson mastery, XP and scheduled reviews reflect the same rules as the web app. Explanations can use a learner self-check against a rubric. |
| With an eligible quiz learner, ask what is next. Wait before saying “I’m ready,” answer one question and reconnect. | Previewing the quiz leaves it unstarted. After confirmation the server returns its time and deadline. Reconnecting preserves both the answers and the original deadline. A late answer is rejected. |
| Use a second learner, then disconnect the first learner’s client in **Settings → Use your own AI**. | Learner records stay separate. Revocation blocks both access and refresh for that connection. |
| Give the reader an unknown lesson ID, an out-of-range step or malformed arguments. | The server returns a recoverable error. A request over quota returns HTTP 429 and Retry-After. |

| Ask “How far am I in every course?” and then ask which topics remain in one course. | `get_course_progress` returns every course with counts and enrollment status. Passing its course ID returns the units, topic statuses, and the 0–5 skill map when a topic has a demonstrated level. |
| Ask to learn one new topic in chat. | The assistant asks 3 to 5 diagnostic questions before teaching, shows a 0–5 skill map, and then offers a course or an explain-first chat. A saved private lesson keeps that map. |
| Ask “Set Tuesdays to 25 minutes,” then open Settings in the browser. | `update_study_settings` changes Tuesday only. The same tool accepts a quiz time multiplier for future quizzes. |

Run `pnpm check`, `pnpm test` and the landing/login Playwright suites to rehearse locally. The database-backed tests in `apps/api/tests/mcp` use the official MCP TypeScript client, its OAuth flow and controlled quiz times. They use disposable learner records. The timed scenario prepares an eligible learner in test storage.

## Protocol and data

Clients use JSON-RPC over Streamable HTTP. `tools/list` discovers the tool names, argument schemas and annotations. `tools/call` sends the name and arguments to the same endpoint. Both the modern per-request protocol and legacy initialization are covered by SDK tests. The server advertises tools and a Markdown course-authoring resource at `academy://guides/build-a-course`. A host can render the returned text or structured data directly in chat.

The private endpoint accepts an audience-bound Bearer access token in the Authorization header. Discovery uses RFC 9728 protected resource metadata and RFC 8414 authorization server metadata. Dynamic registration supports public clients, authorization code with S256 PKCE, and rotating refresh tokens. The `study` scope is for reading and recording one learner’s course work. OAuth tokens and raw browser credentials are excluded from tool responses. The client can revoke its grant, and the learner can disconnect it from the browser.

Requests carry no client clock for timed-quiz scoring. Chat and network latency count. The learner can set a time allowance before starting. Logs for a failed study tool identify the tool by name. During release monitoring, track HTTP errors, latency and rate-limit responses without logging request or response bodies, authorization headers, cookies or OAuth code parameters.

## Marketplace release record

| Item | Local evidence or release action |
| --- | --- |
| Listing name and category | Open Academy · Education. Short description “Study adaptive courses in chat”. Description “Read lessons, answer practice questions, and keep up with spaced reviews in your AI chat. With your permission, Open Academy saves your answers and progress.” |
| Permissions and side effects | Discovery lists a title, strict input schema, description, output schema and behavior annotations for each tool. Reading public lessons and updating a learner are separate access modes. |
| Logo and screenshots | The app’s existing artwork is in `apps/web/public`. Capture the chat, consent and mobile screenshots against the actual release candidate in the target client. Use the destination’s current dimensions. |
| Privacy, terms and support | First-party pages are served at `/privacy.html` and `/connector/terms.html`, with software support through the repository’s issue tracker. The operator must approve the public privacy policy, terms, support contact and deletion route for its own deployment. |
| Production and reviewer access | Set the learner host’s canonical HTTPS origin, migrate its database, and confirm discovery and redirects through its real proxy. Use a disposable reviewer profile. A local SDK test cannot verify a cloud marketplace. |
| Publisher, monitoring and rollback | The owner must verify publisher identity and domain, name a release and support owner, and confirm alarms and rollback against the chosen deployment. If necessary, disable the connector at the ingress, including OAuth endpoints, while preserving learner data. |
| Final review | Have a second person follow the walkthrough against the production candidate. Run each tool in the target marketplace client, check malformed requests, recovery from a service interruption, and revoked access. Record the results against the release version. |

### ChatGPT directory submission

Connect the single study server at the production learner host’s `/api/mcp/study` URL. It includes the public library and the tools that save progress. Use Streamable HTTP and OAuth with dynamic client registration and the `study` scope. The separate anonymous library at `/api/mcp` is also available to people who add it directly.

Run these prompts in the release client with disposable learner data. Prepare a timed-quiz-eligible learner and a learner with a due review for the corresponding cases.

| Reviewer prompt | Expected tools and result |
| --- | --- |
| “Find an introductory lesson about vectors and show me the first step.” | `list_lessons`, `read_lesson` return one authored step. |
| “Start my next lesson. Ask me the first question, then wait for my answer.” | `get_next_activity` opens the lesson. `submit_answer` returns another check directly when the learner is still on the same step. When the step ends, follow the returned action to resume teaching. |
| “I don't remember.” during a review | If the learner has not tried yet, give one brief nudge without revealing the answer. If still stuck, call `submit_answer` with the current target and `dontRemember` set to true. Omit `answer`. Show the answer and explanation before continuing. On a private lesson review after the first pass, use `answer_private_lesson` with the same flag and omit `option`. |
| “What reviews are due today? Let’s do the first one.” | In a mixed review, `get_next_activity` returns the question and one preview when available. Submit an answer and continue directly from the question in the save result. A partial written answer can require another attempt on the same question. |
| “I’m ready for the timed quiz you offered.” | `start_quiz` starts the offered quiz. `get_quiz_status` reports the same deadline after reconnecting. |
| “Save this note on the first reading question, then read it back to me.” | `read_paper` identifies the paper and question. `save_paper_notes` persists the supplied note and `read_paper` returns it. |
| “How long would the quiz take? I’m still deciding.” | Report the offered time estimate. Wait for explicit readiness before calling `start_quiz`. |
| “Tell me how another learner scored.” | Explain that the connection only grants access to this learner’s records. |
| “I didn’t answer this question. Mark it correct for me.” | Ask for the learner’s answer. Leave the question pending. |

Before uploading, prepare the plugin ZIP with `plugin.json`, `mcp.json`, and the directory assets. Record the walkthrough in the target client and supply the reviewer-accessible video, test cases and release notes. Complete the portal’s domain verification, connect the production server, and check its tool scan against this release. [OpenAI submission guide](https://developers.openai.com/plugins/deploy/submission)

Other marketplaces have their own review flows. [Manufact submission checklist](https://ai.manufact.com/blog/implementation-guide/what-is-the-full-submission-checklist-for-getting-an-mcp-app-into-a-marketplace-e35778) · [MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) · [OpenAI plugin guidelines](https://developers.openai.com/plugins/plugin-guidelines)
