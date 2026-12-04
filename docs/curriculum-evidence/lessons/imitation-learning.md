# Imitation learning

[Ross, Gordon and Bagnell, §§2–3, Algorithm 3 DAgger](https://proceedings.mlr.press/v15/ross11a/ross11a.pdf)

| Passage and checked fields | Verification |
|---|---|
| il-train-from-expert — tldr L20, explain L24, Record the expert’s decisions L25, Score a policy against the labels L33, figure/accessible description L42, worked L54 | Supervised action matching compares policy decisions with expert labels at recorded states. On the two expert rows A mismatches one and B matches both. Offline classification accuracy refers only to that state sample. |
| il-trace-mistakes — tldr L74, explain L78, What happens when a request is urgent? L79, figure/accessible description L86, How mistakes build on each other L104, worked L109 | After a wrong first action, the learner visits unchecked states outside the expert trace. Its two decisions on that trajectory both disagree, despite zero error on the two expert rows. The divergence is a constructed example of distribution shift. |
| il-aggregate-data — tldr L129, explain L133, Run the learner and ask the expert L134, Combine the examples and train again L140, figure/accessible description L147, When can we collect these labels? L162, worked L165, Python L178 | Relabeling three learner-visited states adds three rows to the two originals, including a repeated unchecked state. Code returned five examples and revised check/route actions. This simplified DAgger round uses expert labels rather than rewards. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L209 | il-train-from-expert | A demonstrated action is the supervised label for the corresponding state observation. |
| Bullet 2, L210 | il-train-from-expert | Counting disagreements and dividing by the labeled sample size computes empirical action error. |
| Bullet 3, L211 | il-trace-mistakes | A wrong action can take the learner to a state absent from the expert dataset, so training-set accuracy alone does not predict trajectory success. |
| Bullet 4, L212 | il-aggregate-data | The updated training set includes both earlier demonstrations and expert labels on learner-visited states. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/imitation-learning.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Behavior cloning's per-example target is the demonstrator's recorded action. An inaccurate demonstration can therefore be reinforced even if its environmental return is poor.

- Opening L13 (“Imitation learning trains a policy from…”) → il-train-from-expert, L27 (“Behaviour cloning is a form of imitation learning that trains a…”).
- Opening L15 (“A task can be easy to show and hard to describe…”) → il-trace-mistakes, L81 (“A state distribution describes the share of decisions made in…”).
- Recap L7, supervised-learning. A labeled pair (x,y) supplies the target against which the model prediction is scored. New examples need no target for inference. [Prerequisite lesson](../../../content/lessons/supervised-learning.yaml).
- Recap L9, policies-returns. With γ=.5 and next rewards 1,2,4, return is 1+1+1=3. A policy assigns probabilities to available actions in a state. [Prerequisite lesson](../../../content/lessons/policies-returns.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| il-train-from-expert | L21 → L27, L22 → L27, L23 → L35 | L42, Two labelled rows. In state new, the expert and both rules choose… (visible labels include State, check, route) |
| il-trace-mistakes | L75 → L81, L76 → L106, L77 → L118 | L86, Both runs start in urgent. The expert goes through checked to queued… (visible labels include Expert’s run, Rule B’s run, route) |
| il-aggregate-data | L130 → L164, L131 → L168, L132 → L136 | L147, Run the learner and record the state at each decision. Ask the expert… (visible labels include Run learner and record…, Ask expert to label each…, Add the new rows to…, Train a policy on all…) |
