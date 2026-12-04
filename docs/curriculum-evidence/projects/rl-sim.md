# RL simulation project

Project and README anchors refer to rl-sim. The local reference verifier passed ten checks and produced the five learning and update metrics below.

| Occurrence | Independent reasoning or execution |
| --- | --- |
| Background, t-episode | GridWorld maps state i to row i//5 and column i%5. The rng draws a start in [0,24), so state 24 is reserved for the goal. Checked that an upward action from state 0 stays there, pays −.02 and continues. From state 23 on the fiftieth move, moving right reaches 24, returns +1 and stops. Both timer and goal can end the episode; reward is determined by the resulting cell. |
| t-probabilities, t-log-probability, t-gradient | Subtracting the maximum logit preserves softmax ratios. log π(a|s)=θₛₐ−logsumexp(θₛ); differentiating yields one_hot(a)−π in the visited row and zero elsewhere. For four equal logits all probabilities are .25 and the row's log-gradient entries are .75 for the action and −.25 for the others, summing to zero. |
| t-returns, t-reinforce | The reverse recurrence is Gₜ=rₜ₊₁+.97Gₜ₊₁. A trajectory with rewards (−.02,+1) produces returns (.95,1). environment.train subtracts cached state values before updating the baseline halfway toward the batch's state-specific mean. The tabular update ascends the batch mean, and visited states can repeat. Training uses 100 batches × 12 episodes per method. |
| t-ppo | With c=.2, positive A clips above 1.2 and negative A clips below .8. Independent one-row reference calls with ratios 1.4 and .6 yielded respectively objective 1.2 for A=1 and −.8 for A=−1, both with zero gradient. Reversing the advantage signs on those ratios left the gradient nonzero. This explains why the final reported ratio can exceed 1.2 even with clipping. The six PPO updates reuse old log probabilities saved before the loop. |
| t-verify and acceptance | The evaluation score is the mean of undiscounted episode reward sums for 100 seeds starting at 1,000,000 on the same grid; training uses discount .97. The reference scored −.2070 for random, .8990 for REINFORCE and .9178 for PPO. Subtracting the random mean gives 1.1060 and 1.1248. These are paired comparisons on this environment. The separate PPO ratio probe yielded 1.2540113. |

Run `python labs/rl-sim/verify.py --implementation labs/rl-sim/_solution/policy.py --output /tmp/oa-audit-rl-sim.json`.

## Independent project and README coverage recheck, 2026-12-04

Reviewed the objective and background, task titles and instructions (t-probabilities, t-log-probability, t-episode, t-returns, t-gradient, t-reinforce, t-ppo, t-verify), 4 acceptance statements, tests, metrics and extensions alongside the method and fixture evidence above. In a temporary lab copy, ran setup twice around a learner edit and confirmed its preservation. The root verifier ran the reference implementation and returned exactly the 10 declared passing test IDs. Measured metrics: random-return=-0.207, reinforce-return=0.899, ppo-return=0.9178, reinforce-gain=1.106, ppo-gain=1.1248, ppo-probe-ratio=1.25401. All configured thresholds were met on this run.

The follow-ups vary training seeds, PPO epochs or stochastic action replacement. All change an experimental condition; success on the original deterministic transition rules does not determine the new result. The 5 reflection IDs resolve to the project reflection exercises.
