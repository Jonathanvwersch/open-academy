# Model-based reinforcement learning

[Sutton and Barto, ch. 8, models, Dyna and changing environments](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| dyna-environment-model — tldr L18, explain L22, From an action to an outcome L23, figure/accessible description L30, One outcome or a whole list L41, Use the prediction to choose better L45, worked L53 | An environment model predicts successor state and reward conditioned on state/action. Equally likely successors of values 8,2 with γ=.5 and zero reward give targets 4,1 and expectation 2.5. |
| dyna-real-and-simulated — tldr L78, explain L82, Learn from real and predicted outcomes L83, One real action, more updates L89, figure/accessible description L96, How many planning updates? L110, worked L113, Python L130 | The real reward 8 moves warm/serve to 4 from zero with α=.5. A modelled cold/build step now targets 2 and updates its entry to 1. The example prints 4.0,1.0. |
| dyna-wrong-model — tldr L157, explain L161, Why a prediction can go stale L162, Compare a prediction with a real outcome L168, figure/accessible description L173, What a real trial changes L189, worked L192 | With target 8, two half steps from 3 yield 5.5,6.75. A stale model can supply many misleading planning targets even if real experience moves the estimate in the right direction. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L213 | dyna-environment-model | A deterministic environment model can store an observed next-state/reward pair; a distribution model can assign probabilities to several. |
| Bullet 2, L214 | dyna-environment-model | Applying probability weights p and 1−p to outcomes x and y yields their expected target. |
| Bullet 3, L215 | dyna-real-and-simulated | The real sample updates the table once and the n simulated samples update that same table, for 1+n total. |
| Bullet 4, L216 | dyna-wrong-model | Planning from stale transitions can repeatedly reinforce a mistaken target; more simulated updates do not supply new external evidence. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/model-based-rl.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A model can supply a successor state and reward for planning without making that real move. Errors in the model can therefore alter simulated returns.

- Opening L13 (“Model-based reinforcement learning uses an…”) → dyna-real-and-simulated, L93 (“Next, it does n planning updates, where n is a number we set. To…”).
- Recap L7, dynamic-programming. For a fixed action with two equiprobable outcomes, average their r+γV values. A control backup chooses the best action after that averaging. [Prerequisite lesson](../../../content/lessons/dynamic-programming.yaml).
- Recap L9, q-learning. For a nonterminal transition the target is r+γ max_a Q(s′,a); for a terminal transition it is r. A step of size α moves the sampled entry α times its target error. [Prerequisite lesson](../../../content/lessons/q-learning.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| dyna-environment-model | L19 → L25, L20 → L49, L21 → L25 | L30, The input pair cold, build feeds into the environment model, which… (visible labels include Cold, build, Warm, reward 0, Next state, reward) |
| dyna-real-and-simulated | L79 → L91, L80 → L85, L81 → L112 | L96, The real state, action and outcome supply both a direct update to the… (visible labels include Real transition, State, action, outcome, Planning update) |
| dyna-wrong-model | L158 → L164, L159 → L170, L160 → L195 | L173, A number line from 2 to 8 compares two updates starting at 4. The… (visible labels include Planning, 4, New reward) |
