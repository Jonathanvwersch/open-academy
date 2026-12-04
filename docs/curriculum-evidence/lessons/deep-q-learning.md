# Deep Q-learning

[Mnih et al., 2013 §3 Algorithm 1](https://arxiv.org/pdf/1312.5602) · [2015 Nature, Methods and Extended Data Table 1](https://doi.org/10.1038/nature14236)

| Passage and checked fields | Verification |
|---|---|
| dqn-q-network — tldr L24, explain L28, The game level task L29, A network that outputs Q-values L33, figure/accessible description L38, Train the network on the one-step target L64, worked L73 | At s=2 the two output estimates are 4,6. On a right move yielding −1 and next best 7, target=5.3, square loss=.49. Only the selected action has a direct loss; shared parameters can change other estimates. |
| dqn-replay — tldr L121, explain L125, A store of past moves L126, figure/accessible description L133, When the episode ends L165, worked L171 | Replay selects past transitions and reuses them. For the selected nonterminal/terminal pair targets are 3.5 and 10, and predictions 4,7 give mean squared loss 4.625. The 2015 paper specifies 10⁶-frame capacity and minibatches of 32. |
| dqn-target-network — tldr L208, explain L212, The target moves when we train L213, figure/accessible description L231, A frozen copy for the targets L266, worked L275 | Holding a target network fixed keeps the target at 5.3 while the online network updates. Refreshing it immediately would give 4.418 in the illustrated shared-weight case, absolute gap .882. Frozen targets can change at the next copy. |
| dqn-training-loop — tldr L307, explain L311, The DQN loop L312, figure/accessible description L317, Targets for a whole minibatch L352, worked L364, Python L401 | Order of act/record/sample/target/update/copy matches the 2015 algorithm. The included code produced targets [4.4,3.5,10] and mean square loss 5.47 for predictions [4,4,6]. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L444 | dqn-q-network | Selecting one action index from the output row gives the scalar prediction used in this example’s squared loss. |
| Bullet 2, L445 | dqn-replay, dqn-target-network | Random replay reuses stored transitions in a new order. Fixing the target parameters between copies stabilizes a target conditional on the same transition. |
| Bullet 3, L446 | dqn-target-network, dqn-training-loop | A terminal transition removes the future-value term. For an externally truncated continuing task, bootstrap from the reached state, not a reset observation. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/deep-q-learning.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. In place of a separate state/action table, a neural network shares weights across states. A TD update on one screen can therefore alter predictions on another. Mnih et al. (2013), abstract and §3, train from visual input with replay.

- Opening L17 (“Deep Q-learning, often called DQN for Deep…”) → dqn-q-network, L35 (“A Q-network is a neural network that takes a state as input and…”).
- Opening L19 (“A table needs a row for every state. A video…”) → dqn-target-network, L272 (“At regular intervals we copy the trained weights into the target…”).
- Recap L7, q-learning. For a nonterminal transition the target is r+γ max_a Q(s′,a); for a terminal transition it is r. A step of size α moves the sampled entry α times its target error. [Prerequisite lesson](../../../content/lessons/q-learning.yaml).
- Recap L9, exploration. For two actions and uniformly random exploration at ε=.2, a unique greedy action is selected with probability .8+.1=.9. Pure greed can miss an untried better action. [Prerequisite lesson](../../../content/lessons/exploration.yaml).
- Recap L11, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).
- Recap L13, pytorch-basics. A linear forward pass applies one shared affine map per sample. Autodiff fills parameter gradients, and an optimizer update reads them. [Prerequisite lesson](../../../content/lessons/pytorch-basics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| dqn-q-network | L25 → L35, L26 → L70, L27 → L72 | L38, The tile number s equals 2 goes into a Q-network, a linear layer with… (visible labels include tile s = 2, Q(2, left) = 4, largest: greedy choice) |
| dqn-replay | L122 → L130, L123 → L128, L124 → L130 | L133, Five transitions are stored. Only move 5 terminates at the exit on… (visible labels include each move, 4 (2, right, −1, 3, no), 5 (3, right, 10, 4, yes)) |
| dqn-target-network | L209 → L268, L210 → L295, L211 → L295 | L231, Three rows on a number line from 4 to 6.5. Before the step, the blue… (visible labels include Before the step: gap 0.7, prediction and target…, 6.5) |
| dqn-training-loop | L308 → L365, L309 → L314, L310 → L360 | L317, DQN loop: act epsilon-greedily with the Q-network; store the… (visible labels include 1. act ε-greedily, 4. targets from, copy θ into θ⁻) |
