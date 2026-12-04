# Trust regions

[Schulman et al., TRPO §§3–6, Eq. 14 and Appendix C line search](https://arxiv.org/pdf/1502.05477)

| Passage and checked fields | Verification |
|---|---|
| trpo-kl — tldr L19, explain L23, Compare two policies in one state L24, Average over visits L36, A mean can hide a big change L44, worked L47 | Old-to-candidate Bernoulli KL for (.5,.5) vs (.3,.7) is .087177 nats; averaging it with a zero-change visit gives .04359. The finite-batch mean gives more weight to visited states. |
| trpo-score — tldr L64, explain L68, Compare an action with the usual return L69, Adjust for the new action probabilities L77, Use the old mix of visits L91, worked L94 | Defend/attack ratios .25/.5 and .75/.5 weight advantages −2,+2, giving surrogate 1 versus 0 at the old policy. Ratios adjust sampled action likelihoods, and the state distribution remains that of collected data. |
| trpo-search — tldr L122, explain L126, Propose a change to the policy L127, Check the full change, then try less L133, From the full step to the half step L139, figure/accessible description L144, What passing tells us L159, worked L162, Python L186 | At attack=.75, KL=.14384 exceeds .04. At .625 it is .03227 and surrogate=.5, so backtracking accepts the half step. Code printed .5. This sample cannot certify improvement everywhere. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L207 | trpo-kl | Averaging old-to-candidate KL weights states by their sample frequencies. This need not bound the maximum divergence at an individual state. |
| Bullet 2, L208 | trpo-score | The old action probability is the denominator, with support required for estimated ratios. Each ratio multiplies its advantage. |
| Bullet 3, L209 | trpo-search | A shorter step must both improve the surrogate and meet the sampled KL limit. If none passes, retaining the old policy is defined. |
| Bullet 4, L210 | trpo-kl, trpo-search | Both quantities are finite-batch estimates. They cannot by themselves prove improvement of population return. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/trust-regions.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. An expectation of statewise KL divergences bounded by δ permits some individual states to exceed δ. The local quadratic KL approximation is not a hard per-action ratio bound.

- Opening L12 (“A trust region is the set of possible new…”) → trpo-kl, L38 (“A batch is the experience collected while running the old…”).
- Opening L14 (“A policy gradient points uphill from the…”) → trpo-search, L161 (“Passing both checks says the candidate improved the score on the…”).
- Recap L6, policy-gradients. A sampled score-function term is (G−b)∇log π(a|s). Positive advantage favors that action locally. An action-independent baseline has zero expected score contribution conditional on state. [Prerequisite lesson](../../../content/lessons/policy-gradients.yaml).
- Recap L8, information-theory. KL(p||q)=Σp log(p/q). For p=(1,0), q=(.5,.5), the forward value is ln 2 and the reverse diverges. [Prerequisite lesson](../../../content/lessons/information-theory.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| trpo-kl | L20 → L28, L21 → L50, L22 → L59 | No embedded SVG |
| trpo-score | L65 → L75, L66 → L83, L67 → L93 | No embedded SVG |
| trpo-search | L123 → L129, L124 → L189, L125 → L135 | L144, Along the proposed update, the old policy is at fraction zero on the… (visible labels include Old policy, 1. Full step, KL too high) |
