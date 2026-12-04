# Policy gradients

[Sutton and Barto, ch. 13](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) §§13.1–13.4, policy-gradient theorem and REINFORCE with baseline.

| Passage and checked fields | Verification |
|---|---|
| pg-score — tldr L24, explain L29, A game agent that picks a direction L30, The score of a policy L40, figure/accessible description L49, Climbing the score L71, worked L79 | At θ=0 each direction has probability .5. RRR probability .125 gives discounted return 6.2; LRRR probability .0625 gives 4.58. The plotted J averages all trajectories, not just these two. |
| pg-log-trick — tldr L125, explain L130, One choice, then stop L131, The log-derivative trick L143, worked L159 | For p=σ(θ), score derivatives for B,A are 1−p and −p. At p=.5 and rewards 3 and 1 their weighted gradient expectation is .5, agreeing with direct differentiation of 1+2p. |
| pg-reinforce — tldr L201, explain L205, From one choice to an episode L206, Only the action probabilities depend on the policy L214, Which rewards count for a choice? L238, figure/accessible description L243, worked L263 | For the single RRR trajectory the log-score sum is 1.5 and return 6.2; ascent at .1 updates θ to .93 and right probability .717. This is a sampled full-return estimator. |
| pg-baseline — tldr L293, explain L297, Noisy estimates L298, Subtracting a baseline L310, figure/accessible description L326, Why the average stays the same L343, Limitations L359, worked L362 | A state-only baseline has zero expected score contribution. Baselines 10 and 30 give estimates (1.5,−.5) and (−8.5,9.5), both averaging .5 but with very different variance. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
