# Request scheduling

[Kwon et al., §§2–4, Figs. 4–7](https://arxiv.org/pdf/2309.06180) §4.5, Scheduling and Preemption.

| Passage and checked fields | Verification |
|---|---|
| rs-admission — tldr L20, explain L24, What must fit before a request starts? L25, figure/accessible description L34, Count blocks for the prompt L48, Why allocate just the prompt? L56, worked L59, Python L73 | At four slots/block the five-token prompt needs two blocks. A uses two, B uses three of the six, so one free block fails admission; snippet returned False. Physical fragmentation and reservation policy affect real admission. |
| rs-preemption — tldr L95, explain L99, Which reply keeps going? L100, How does a paused reply resume? L104, Follow the six blocks L110, figure/accessible description L115, worked L142 | When A and B each reach twelve cached tokens, neither has a spare slot. Pausing B can admit A’s next block. Swapping at 3 ms each way costs 6 ms against 10 ms recomputation under the stated estimates. |
| rs-latency — tldr L161, explain L165, When is a reply fast enough? L166, See how a pause affects the result L177, Process a prompt in one step or several L185, worked L188 | An SLO is scored per eligible request on the joint TTFT/mean-ITL limits. Two versus three of four meeting both give 50% and 75%; counting the two criteria separately would not give joint attainment. Single-token completions are explicitly excluded here. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
