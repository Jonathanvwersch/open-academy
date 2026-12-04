# Value functions

[Sutton and Barto, ch. 3, Bellman expectation and optimality equations](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| vf-state-value — tldr L18, explain L22, Returns from different starting tiles L23, Adding up the reward to come L31, figure/accessible description L47, Write the expected return L75, Values depend on the policy L83, worked L95 | Always right gives values 6.2,8,10,0. With .75 right at tile 3 and a left detour returning to it, v=.75×10+.25×(−1+.9×(−1+.9v)), yielding v≈8.809. The calculation allows repeated visits. |
| vf-action-value — tldr L120, explain L124, Asking about one move L125, Two moves from tile 2 L131, figure/accessible description L136, The action value L159, Combine action values into a state value L174, worked L185 | Action value conditions on the first action and then follows the policy. At 1, right gives 6.2; left self-loop gives −1+.9×6.2=4.58. State value averages action values under the policy. |
| vf-bellman-expectation — tldr L208, explain L212, One step plus the rest L213, The Bellman expectation equation L219, One Bellman backup L227, figure/accessible description L234, worked L255 | At tile 2 the two targets are 7.1 and 3.5. Averaging under weights .8,.2 gives 6.38. A backup computed on current estimates need not already be a fixed point. |
| vf-bellman-optimality — tldr L288, explain L292, Compare the expected returns L293, The Bellman optimality equation L297, Backups that spread the reward L307, Reading off the best move L331, worked L342 | Maximizing over actions yields successive synchronous tables (−1,−1,10), (−1.9,8,10), (6.2,8,10); a repeat leaves them fixed. Summing stochastic outcomes belongs inside the action comparison. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L365 | vf-state-value | State value averages over all policy-induced continuations. Changing the policy can change that average, though two policies can agree. |
| Bullet 2, L366 | vf-action-value | Action value fixes the first action and then averages policy continuations. For a deterministic outcome this is r+γVπ(s′). |
| Bullet 3, L367 | vf-bellman-expectation | First average the conditional outcomes for each action, then average actions by π to obtain the expectation backup. |
| Bullet 4, L368 | vf-bellman-optimality | The maximum is over expected action returns, not a per-outcome maximum. With discounted finite dynamics the optimality backup is a contraction. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/value-functions.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Vπ(s) averages r+γVπ(s′) under the policy and environment law. Qπ(s,a) instead conditions the first action and follows π thereafter.

- Opening L11 (“A state-value function gives the expected…”) → vf-action-value, L127 (“The action value Q^\pi(s,a) is the expected return when the…”).
- Opening L13 (“A valuable game move might cost a point now and…”) → vf-bellman-expectation, L221 (“When outcomes aren't certain, average r+\gamma V^\pi(s') over…”).
- Recap L7, policies-returns. With γ=.5 and next rewards 1,2,4, return is 1+1+1=3. A policy assigns probabilities to available actions in a state. [Prerequisite lesson](../../../content/lessons/policies-returns.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| vf-state-value | L19 → L25, L20 → L96, L21 → L81 | L47, A four-tile game level. Orange arrows show the policy always moving… (visible labels include tile 1, V = 0, Policy: always move…) |
| vf-action-value | L121 → L127, L122 → L161, L123 → L182 | L136, The four-tile game level with values 6.2, 8, 10 and 0 under the… (visible labels include tile 1, V = 8, left: −1 + 0.9 × 6.2 =…) |
| vf-bellman-expectation | L209 → L273, L210 → L221, L211 → L229 | L234, A backup for tile 2. From the tile 2 box at the top, an orange arrow… (visible labels include tile 2: new estimate, reward −1, estimate V(3) = 9) |
| vf-bellman-optimality | L289 → L295, L290 → L299, L291 → L354 | No embedded SVG |
