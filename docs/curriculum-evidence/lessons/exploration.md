# Exploration

[Sutton and Barto, §§2.2–2.4, action-value estimates and epsilon-greedy](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) · [Mnih et al., A3C §4, entropy regularization](https://arxiv.org/pdf/1602.01783)

| Passage and checked fields | Verification |
|---|---|
| xpl-greedy-trap — tldr L21, explain L25, A slot-machine game with two buttons L26, Stuck after one unlucky pull L32, figure/accessible description L39, Exploiting and exploring L55, worked L60 | A’s known payout is 1, B’s expected payout 2 despite a possible first zero. Greedy selection can then repeatedly choose A, losing 100 expected reward over the next 100 compared with always taking B. |
| xpl-epsilon-greedy — tldr L77, explain L82, Explore at random, now and then L83, The chance of each action L87, figure/accessible description L92, Choosing epsilon L127, worked L130 | With ε=.1 across two actions, the greedy action has probability .95. When A is currently greedy the expected per-pull reward is 1.05; with B greedy it is 1.95. This trades exploration against immediate reward. |
| xpl-entropy-bonus — tldr L154, explain L158, Learning the chances of actions L159, How spread out the action probabilities are L163, figure/accessible description L168, The entropy bonus L177, worked L184 | Binary entropy at .5,.9,.99 is .6931,.3251,.0560 nats. At coefficient .5, the lower immediate return .9 can yield the larger regularized objective (.9+.1625 vs .99+.028). High entropy by itself cannot assure good returns. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L218 | xpl-greedy-trap | One unlucky draw can leave the truly better arm with a worse estimate, making further information valuable. |
| Bullet 2, L219 | xpl-epsilon-greedy | Given one greedy winner and uniform exploration, it receives both 1−ε and ε/k mass. Other actions each receive ε/k. |
| Bullet 3, L220 | xpl-epsilon-greedy | An ε schedule reduces random trials over time. Immediate reward can fall, although a particular exploratory choice may still win. |
| Bullet 4, L221 | xpl-entropy-bonus | The entropy term averages −Σπ log π over sampled visits, so repeated states count repeatedly. A positive β rewards more spread. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/exploration.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For two actions and uniformly random exploration at ε=.2, a unique greedy action is selected with probability .8+.1=.9. Pure greed can miss an untried better action.

- Opening L11 (“An agent can exploit by picking the action with…”) → xpl-epsilon-greedy, L142 (“Whenever B looks best, the expected reward is 1.95 per pull.…”).
- Opening L13 (“An agent observes the reward for the action it…”) → xpl-epsilon-greedy, L131 (“Using \varepsilon=0.1 , compare what the agent expects to earn…”).
- Opening L15 (“We can also encourage exploration by giving the…”) → xpl-entropy-bonus, L165 (“Policy entropy measures how hard the action is to predict in one…”).
- Recap L7, policies-returns. With γ=.5 and next rewards 1,2,4, return is 1+1+1=3. A policy assigns probabilities to available actions in a state. [Prerequisite lesson](../../../content/lessons/policies-returns.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| xpl-greedy-trap | L22 → L57, L23 → L61, L24 → L57 | L39, Bar chart for the two-armed slot-machine game. Arm A: true average… (visible labels include true average reward, 2, estimate stuck at 0) |
| xpl-epsilon-greedy | L78 → L117, L79 → L117, L80 → L85, L81 → L129 | L92, Probability tree for epsilon-greedy on the slot machine with epsilon… (visible labels include before each pull, arm A: 0.05, in total: arm A 0.9 +…) |
| xpl-entropy-bonus | L155 → L161, L156 → L165, L157 → L179 | L168, Three policies over two actions A and B, drawn as blue probability… (visible labels include probability of each…, 0.1, entropy ≈ 0.06) |
