# Exploration

[Sutton and Barto, §§2.2–2.4, action-value estimates and epsilon-greedy](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) · [Mnih et al., A3C §4, entropy regularization](https://arxiv.org/pdf/1602.01783)

| Passage and checked fields | Verification |
|---|---|
| xpl-greedy-trap — tldr L21, explain L25, A slot-machine game with two buttons L26, Stuck after one unlucky pull L32, figure/accessible description L39, Exploiting and exploring L55, worked L60 | A’s known payout is 1, B’s expected payout 2 despite a possible first zero. Greedy selection can then repeatedly choose A, losing 100 expected reward over the next 100 compared with always taking B. |
| xpl-epsilon-greedy — tldr L77, explain L82, Explore at random, now and then L83, The chance of each action L87, figure/accessible description L92, Choosing epsilon L127, worked L130 | With ε=.1 across two actions, the greedy action has probability .95. When A is currently greedy the expected per-pull reward is 1.05; with B greedy it is 1.95. This trades exploration against immediate reward. |
| xpl-entropy-bonus — tldr L154, explain L158, Learning the chances of actions L159, How spread out the action probabilities are L163, figure/accessible description L168, The entropy bonus L177, worked L184 | Binary entropy at .5,.9,.99 is .6931,.3251,.0560 nats. At coefficient .5, the lower immediate return .9 can yield the larger regularized objective (.9+.1625 vs .99+.028). High entropy by itself cannot assure good returns. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
