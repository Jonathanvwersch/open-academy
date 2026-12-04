# Imitation learning

[Ross, Gordon and Bagnell, §§2–3, Algorithm 3 DAgger](https://proceedings.mlr.press/v15/ross11a/ross11a.pdf)

| Passage and checked fields | Verification |
|---|---|
| il-train-from-expert — tldr L20, explain L24, Record the expert’s decisions L25, Score a policy against the labels L33, figure/accessible description L42, worked L54 | Supervised action matching compares policy decisions with expert labels at recorded states. On the two expert rows A mismatches one and B matches both. Offline classification accuracy refers only to that state sample. |
| il-trace-mistakes — tldr L74, explain L78, What happens when a request is urgent? L79, figure/accessible description L86, How mistakes build on each other L104, worked L109 | After a wrong first action, the learner visits unchecked states outside the expert trace. Its two decisions on that trajectory both disagree, despite zero error on the two expert rows. The divergence is a constructed example of distribution shift. |
| il-aggregate-data — tldr L129, explain L133, Run the learner and ask the expert L134, Combine the examples and train again L140, figure/accessible description L147, When can we collect these labels? L162, worked L165, Python L178 | Relabeling three learner-visited states adds three rows to the two originals, including a repeated unchecked state. Code returned five examples and revised check/route actions. This simplified DAgger round uses expert labels rather than rewards. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
