# Deep Q-learning

[Mnih et al., 2013 §3 Algorithm 1](https://arxiv.org/pdf/1312.5602) · [2015 Nature, Methods and Extended Data Table 1](https://doi.org/10.1038/nature14236)

| Passage and checked fields | Verification |
|---|---|
| dqn-q-network — tldr L24, explain L28, The game level task L29, A network that outputs Q-values L33, figure/accessible description L38, Train the network on the one-step target L64, worked L73 | At s=2 the two output estimates are 4,6. On a right move yielding −1 and next best 7, target=5.3, square loss=.49. Only the selected action has a direct loss; shared parameters can change other estimates. |
| dqn-replay — tldr L121, explain L125, A store of past moves L126, figure/accessible description L133, When the episode ends L165, worked L171 | Replay selects past transitions and reuses them. For the selected nonterminal/terminal pair targets are 3.5 and 10, and predictions 4,7 give mean squared loss 4.625. The 2015 paper specifies 10⁶-frame capacity and minibatches of 32. |
| dqn-target-network — tldr L208, explain L212, The target moves when we train L213, figure/accessible description L231, A frozen copy for the targets L266, worked L275 | Holding a target network fixed keeps the target at 5.3 while the online network updates. Refreshing it immediately would give 4.418 in the illustrated shared-weight case, absolute gap .882. Frozen targets can change at the next copy. |
| dqn-training-loop — tldr L307, explain L311, The DQN loop L312, figure/accessible description L317, Targets for a whole minibatch L352, worked L364, Python L401 | Order of act/record/sample/target/update/copy matches the 2015 algorithm. The included code produced targets [4.4,3.5,10] and mean square loss 5.47 for predictions [4,4,6]. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
