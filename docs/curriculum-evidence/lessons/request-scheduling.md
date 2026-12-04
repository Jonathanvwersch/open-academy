# Request scheduling

[Kwon et al., §§2–4, Figs. 4–7](https://arxiv.org/pdf/2309.06180) §4.5, Scheduling and Preemption.

| Passage and checked fields | Verification |
|---|---|
| rs-admission — tldr L20, explain L24, What must fit before a request starts? L25, figure/accessible description L34, Count blocks for the prompt L48, Why allocate just the prompt? L56, worked L59, Python L73 | At four slots/block the five-token prompt needs two blocks. A uses two, B uses three of the six, so one free block fails admission; snippet returned False. Physical fragmentation and reservation policy affect real admission. |
| rs-preemption — tldr L95, explain L99, Which reply keeps going? L100, How does a paused reply resume? L104, Follow the six blocks L110, figure/accessible description L115, worked L142 | When A and B each reach twelve cached tokens, neither has a spare slot. Pausing B can admit A’s next block. Swapping at 3 ms each way costs 6 ms against 10 ms recomputation under the stated estimates. |
| rs-latency — tldr L161, explain L165, When is a reply fast enough? L166, See how a pause affects the result L177, Process a prompt in one step or several L185, worked L188 | An SLO is scored per eligible request on the joint TTFT/mean-ITL limits. Two versus three of four meeting both give 50% and 75%; counting the two criteria separately would not give joint attainment. Single-token completions are explicitly excluded here. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L226 | rs-admission | Under the specified admission rule ceil(prompt length/block capacity) must fit in currently free blocks. Other policies can reserve space for later decode. |
| Bullet 2, L227 | rs-preemption | Eviction releases capacity at a cost: restoration needs a saved cache, and recomputation needs the appropriate token prefix. |
| Bullet 3, L228 | rs-latency | Goodput under two latency targets uses their intersection. Passing counts for each target separately cannot establish how many pass both. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/request-scheduling.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Prefilling a long request in one uninterrupted chunk can delay the next token of an active request. Smaller chunks can reduce that stall at an overhead cost.

- Opening L13 (“Request scheduling is the rule a model server…”) → rs-admission, L27 (“Admission is the decision to add a waiting request to the group…”).
- Opening L15 (“Waiting for cache space can delay a reply's…”) → rs-latency, L179 (“Take B's chat with a nine-token prompt. The five-token reply…”).
- Recap L7, llm-serving. A request completing generation frees a batch slot. Continuous batching can insert a waiting request before the other active sequences finish. [Prerequisite lesson](../../../content/lessons/llm-serving.yaml).
- Recap L9, inference-metrics. With arrivals at 0 and emitted tokens at 2,2.5,3 seconds, TTFT is 2 seconds and the two inter-token gaps average .5 seconds. Aggregate token throughput uses total elapsed time. [Prerequisite lesson](../../../content/lessons/inference-metrics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rs-admission | L21 → L27, L22 → L54, L23 → L58 | L34, Six cache blocks, each holding four tokens. A fills two blocks; B… (visible labels include Cache blocks before C…, B, C needs two blocks. Only…) |
| rs-preemption | L96 → L141, L97 → L145, L98 → L106 | L115, Each colored block belongs to the request named on it. A starts with… (visible labels include One block is free. C is…, Both reach 12 tokens and…, Colors show who holds…) |
| rs-latency | L162 → L179, L163 → L189, L164 → L173 | No embedded SVG |
