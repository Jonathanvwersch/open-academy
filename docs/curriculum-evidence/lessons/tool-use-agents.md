# Tool-using agents

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| TOOL-L1 | objective, recap, where_this_fits, tool-use-choose-call.tldr/explain/worked, summary | ReAct §2 and §3.1 specify an action space and actions with arguments. The example search accepts a phrase, while reading requires an exact page name. The first rendered diagram/description put model proposal before application execution. Prompt demonstration and supervised weight updates are distinguished by GPT-3 §1. [Yao et al.](https://arxiv.org/pdf/2210.03629) · [Brown et al.](https://arxiv.org/pdf/2005.14165) |
| TOOL-L2 | tool-use-return-result.tldr/explain/worked, dispatcher code, summary | §2 describes an observation returned by the environment and appended to interaction history. Running the example yielded ('observation', 'Cache guide'). The second rendered diagram/description label the outgoing call and incoming observation separately. A page title can identify a source without establishing the requested release. |
| TOOL-L3 | tool-use-plan-next.tldr/explain/worked, summary | Fig. 1 and §3.1 show reasoning interleaved with search, lookup and finish. The authors' appendix example p. 20 changes a query following a failed lookup. The lesson's third rendered diagram and description allow another action or final answer. In its invented evidence release 2 introduces caching and release 3 improves speed: only the former answers the question. A miss can warrant a new query or an explicit lack-of-evidence report. [ReAct](https://arxiv.org/pdf/2210.03629) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L198 | tool-use-choose-call | The structured name and arguments are a proposed action, and execution is performed outside the language model. |
| Bullet 2, L199 | tool-use-return-result | Supplying a returned value in the next context lets the model condition on an actual observation. |
| Bullet 3, L200 | tool-use-plan-next | In the worked loop a search observation changes the next query/action before the response. |
| Bullet 4, L201 | tool-use-return-result, tool-use-plan-next | A retrieved result about a related entity cannot by itself support a claim about the requested one; the loop must obtain matching evidence. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/tool-use-agents.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A tool call supplies an action and arguments. The external result then enters the next context; emitting text that resembles a call alone does not execute it.

- Opening L12 (“A language-model agent is a system that uses a…”) → tool-use-choose-call, L57 (“The model has selected the search tool and the phrase to search…”).
- Opening L14 (“Suppose someone asks which release added a…”) → tool-use-choose-call, L28 (“Suppose our application answers questions about a library's…”).
- Recap L6, prompting. Changing instructions, examples or context changes the conditioned next-token distribution with the deployed weights fixed. [Prerequisite lesson](../../../content/lessons/prompting.yaml).
- Recap L8, sft. With response-only loss, prompt tokens enter the conditioning context but only labeled response predictions contribute directly to the objective. [Prerequisite lesson](../../../content/lessons/sft.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| tool-use-choose-call | L20 → L26, L21 → L57, L22 → L26 | L31, The user asks which release added vector caching. The model proposes… (visible labels include Which release added…, Model proposes a call, find_page("vector…, Application runs the…) |
| tool-use-return-result | L70 → L106, L71 → L76, L72 → L101 | L81, The model sends a call for vector caching to the application. The… (visible labels include Model, Observation, Application runs…) |
| tool-use-plan-next | L146 → L152, L147 → L175, L148 → L187 | L157, A thought about what information is missing leads to a call. The… (visible labels include Thought about what is…, Application runs it, Final answer if supported) |
