# Proximal policy optimization

[Schulman et al., PPO §§2–5, Eqs. 5–7, 10–12, Algorithm 1](https://arxiv.org/pdf/1707.06347) · [GAE §3](https://arxiv.org/pdf/1506.02438)

| Passage and checked fields | Verification |
|---|---|
| ppo-advantage — tldr L21, explain L25, Train a critic to predict returns L26, Better or worse than usual L32, figure/accessible description L43, worked L75 | One-step TD error at tile 2 is −1+.9×9−7=.1 right or −1+.9×5−7=−3.5 left. Terminal continuation is zero. |
| ppo-gae — tldr L100, explain L104, Estimate advantage from one move or a full run L105, Adding up the one-step errors L111, worked L140 | For γ=.9,λ=.5, TD errors .3,.1,1 give backward GAE 1,.55,.5475. With λ=1 the first estimate is 1.2 and λ=0 uses the one-step errors. |
| ppo-ratio — tldr L193, explain L198, Reusing a batch L199, The probability ratio L205, The surrogate objective L213, Nothing limits the change L228, worked L233 | The ratio is current probability divided by the fixed collection probability of the sampled action. At initialization it is one. The surrogate adjusts sampled actions, not the state distribution. |
| ppo-clip — tldr L281, explain L285, Clipping the ratio L286, What the minimum does L294, figure/accessible description L297, Why stop giving extra credit? L342, worked L345 | Taking the smaller clipped/unclipped score yields a plateau only above 1+c for positive advantage or below 1−c for negative advantage. It bounds the incentive on one term; parameter sharing can still move probabilities. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L398 | ppo-advantage | One-step TD error uses the critic to estimate Q−V. At a terminal transition the next-state estimate is zero. |
| Bullet 2, L399 | ppo-gae | Weighing successive deltas by γλ gives δ alone at λ=0; for a complete episode λ=1 telescopes to discounted return minus the starting value. |
| Bullet 3, L400 | ppo-ratio | Divide current by frozen behavior action probability for the sampled action. Retaining the old denominator permits several passes over the batch. |
| Bullet 4, L401 | ppo-clip | With A>0 the term flattens above 1+ε; with A<0 it flattens below 1−ε. The parameter update is not hard-constrained. |
| Bullet 5, L402 | ppo-gae, ppo-ratio, ppo-clip | The rollout supplies fixed behavior probabilities and estimated advantages. Optimizing several passes changes current probabilities only. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/ppo.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For a sampled action with positive advantage, clipping caps the surrogate gain above 1+ε. It provides no hard guarantee on policy ratios after optimization.

- Opening L15 (“Proximal policy optimization (PPO) is a policy…”) → ppo-ratio, L201 (“A batch is a group of moves recorded under one policy. Using…”).
- Recap L7, policy-gradients. A sampled score-function term is (G−b)∇log π(a|s). Positive advantage favors that action locally. An action-independent baseline has zero expected score contribution conditional on state. [Prerequisite lesson](../../../content/lessons/policy-gradients.yaml).
- Recap L9, value-functions. Vπ(s) averages r+γVπ(s′) under the policy and environment law. Qπ(s,a) instead conditions the first action and follows π thereafter. [Prerequisite lesson](../../../content/lessons/value-functions.yaml).
- Recap L11, actor-critic. A TD error r+γV(s′)−V(s) is positive when the observed bootstrapped target exceeds the critic's baseline. [Prerequisite lesson](../../../content/lessons/actor-critic.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ppo-advantage | L22 → L28, L23 → L34, L24 → L74 | L43, Four tiles in a row, numbered 1 to 4, with critic values 5, 7, 9 and… (visible labels include V = 5, tile 2, left: δ = −3.5) |
| ppo-gae | L101 → L109, L102 → L121, L103 → L113 | No embedded SVG |
| ppo-ratio | L194 → L203, L195 → L207, L196 → L230, L197 → L268 | No embedded SVG |
| ppo-clip | L282 → L340, L283 → L384, L284 → L290 | L297, Two plots of one sample term against the ratio rho from 0 to 2, with… (visible labels include advantage = +1, 1.2, flat) |
