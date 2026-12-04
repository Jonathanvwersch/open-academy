# Policy gradients

[Sutton and Barto, ch. 13](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) §§13.1–13.4, policy-gradient theorem and REINFORCE with baseline.

| Passage and checked fields | Verification |
|---|---|
| pg-score — tldr L24, explain L29, A game agent that picks a direction L30, The score of a policy L40, figure/accessible description L49, Climbing the score L71, worked L79 | At θ=0 each direction has probability .5. RRR probability .125 gives discounted return 6.2; LRRR probability .0625 gives 4.58. The plotted J averages all trajectories, not just these two. |
| pg-log-trick — tldr L125, explain L130, One choice, then stop L131, The log-derivative trick L143, worked L159 | For p=σ(θ), score derivatives for B,A are 1−p and −p. At p=.5 and rewards 3 and 1 their weighted gradient expectation is .5, agreeing with direct differentiation of 1+2p. |
| pg-reinforce — tldr L201, explain L205, From one choice to an episode L206, Only the action probabilities depend on the policy L214, Which rewards count for a choice? L238, figure/accessible description L243, worked L263 | For the single RRR trajectory the log-score sum is 1.5 and return 6.2; ascent at .1 updates θ to .93 and right probability .717. This is a sampled full-return estimator. |
| pg-baseline — tldr L293, explain L297, Noisy estimates L298, Subtracting a baseline L310, figure/accessible description L326, Why the average stays the same L343, Limitations L359, worked L362 | A state-only baseline has zero expected score contribution. Baselines 10 and 30 give estimates (1.5,−.5) and (−8.5,9.5), both averaging .5 but with very different variance. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L397 | pg-score | The objective is expected return, so the sign for maximizing it is plus a learning rate times its gradient. Finite or noisy steps need not improve every run. |
| Bullet 2, L398 | pg-log-trick | Substituting ∇π=π∇log π in a sum over actions makes that derivative an expectation under the sampling policy. |
| Bullet 3, L399 | pg-reinforce | The trajectory probability is a product of policy factors. Its log gradient sums the visited action log gradients when dynamics do not depend on the policy parameters directly. |
| Bullet 4, L400 | pg-baseline | For an action-independent baseline the policy-weighted action score gradient sums to ∇Σπ=0. Variance reduction depends on the baseline chosen. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/policy-gradients.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A sampled score-function term is (G−b)∇log π(a|s). Positive advantage favors that action locally. An action-independent baseline has zero expected score contribution conditional on state.

- Opening L17 (“A policy gradient method updates a policy's…”) → pg-score, L73 (“We want J as large as possible, so we turn gradient descent…”).
- Opening L19 (“A policy's average return depends on game rules…”) → pg-baseline, L308 (“This big spread is noise in the estimate. A single pull may send…”).
- Recap L7, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).
- Recap L9, policies-returns. With γ=.5 and next rewards 1,2,4, return is 1+1+1=3. A policy assigns probabilities to available actions in a state. [Prerequisite lesson](../../../content/lessons/policies-returns.yaml).
- Recap L11, chain-rule. For positive p(θ), differentiating log p(θ) gives p′(θ)/p(θ). Multiplying this score by probability recovers p′(θ). [Prerequisite lesson](../../../content/lessons/chain-rule.yaml).
- Recap L13, maximum-likelihood. Independent observation likelihoods multiply, hence positive likelihoods have additive logs. For known common Gaussian variance the negative log likelihood is an additive constant plus scaled squared error. [Prerequisite lesson](../../../content/lessons/maximum-likelihood.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pg-score | L25 → L42, L26 → L85, L27 → L73, L28 → L77 | L49, The score J of theta, the expected return, plotted for theta from… (visible labels include θ = 0, J ≈ −1.42, −4, expected return J(θ)) |
| pg-log-trick | L126 → L133, L127 → L145, L128 → L145, L129 → L189 | No embedded SVG |
| pg-reinforce | L202 → L212, L203 → L212, L204 → L234 | L243, A four-tile game level. The character starts on tile 1 and moves… (visible labels include 1, start, right, +10, return G₀ = 6.2, sum of…) |
| pg-baseline | L294 → L355, L295 → L312, L296 → L355 | L326, Bars of the one-pull slope estimates at theta 0 for arms paying 11… (visible labels include 6.5, pull B, baseline b = 12) |
