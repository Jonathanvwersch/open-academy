# exploration blind solutions

Seed 1. Recorded from learner-visible packets before opening the keys.

- `xpl-trap-basics` — a — To choose an action to gather evidence about its rewards.
- `xpl-trap-self-explain` — a — The greedy agent never pulls B again, and an estimate only changes when its arm is pulled.
- `xpl-trap-estimate` — 1.75 if estimate is sample mean; rule unspecified.
- `xpl-trap-next-pull` — a — It pulls A, and may never learn whether B is really better, since B was judged on one pull.
- `xpl-trap-tried-once` — a — One pull can give a reward far from the arm's average, and the agent may never try that arm again.
- `xpl-trap-cost` — 400 from (6−2)×100.
- `xpl-trap-robot-grip` — a — The agent needs more evidence about method 2 because its first failure may have been bad luck.
- `xpl-eps-basics` — a — With probability $\varepsilon$ it picks an action at random, and otherwise it takes the best-looking action.
- `xpl-eps-self-explain` — a — The exploit branch gives $0.9$, and the random pick lands on A half the time, adding $0.05$.
- `xpl-eps-best-prob` — 0.85
- `xpl-eps-zero` — a — $\varepsilon=0$
- `xpl-eps-other-prob` — 0.05
- `xpl-eps-expected` — 3.7
- `xpl-eps-schedule` — a — Start high and lower it to a small positive value once the estimates are reliable.
- `xpl-eps-headlines` — 0.2
- `xpl-ent-basics` — a — How spread out the policy's probabilities over the actions are.
- `xpl-ent-self-explain` — a — Its bonus, $0.5\times0.33$, is $0.135$ more than X's, which outweighs the $0.09$ of return it gives up.
- `xpl-ent-highest` — a — $0.5$ and $0.5$
- `xpl-ent-objective` — −0.02
- `xpl-ent-huge-weight` — a — It can favor picking the two actions with similar probabilities even when one earns more on average.
- `xpl-ent-break-even` — 0.32
- `xpl-ent-sparse-reward` — a — Random actions almost never produce that exact sequence, so it has no reward to learn from.
- `xpl-explain-problem` — Greedy choice may never revisit a good move with an unlucky low estimate. Epsilon-greedy sometimes chooses uniformly at random. A positive entropy bonus rewards policies with more spread-out action probabilities.
- `xpl-recall-greedy-trap-say` — Greedy chooses the largest estimated value. A single poor reward may suppress an action's estimate and stop the agent sampling it again.
- `xpl-recall-greedy-trap-contrast` — a — Exploitation
- `xpl-recall-greedy-trap-contrast2` — a — The average of the rewards that arm has paid so far
- `xpl-recall-epsilon-greedy-say` — Choose uniformly among all actions with probability epsilon and otherwise greedily. The random branch can also select the unique best action.
- `xpl-recall-epsilon-greedy-contrast` — a — It always takes the action with the best estimate and can get stuck
- `xpl-recall-epsilon-greedy-formula` — eps/k
- `xpl-recall-entropy-bonus-say` — Entropy measures uncertainty across the policy's action probabilities at a state. Adding a positive multiple of entropy rewards a less concentrated policy at the same return.
- `xpl-recall-entropy-bonus-contrast` — a — The policy that chooses both actions equally often
- `xpl-recall-entropy-bonus-formula` — R+beta*H
