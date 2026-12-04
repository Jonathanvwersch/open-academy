# Trust regions

[Schulman et al., TRPO §§3–6, Eq. 14 and Appendix C line search](https://arxiv.org/pdf/1502.05477)

| Passage and checked fields | Verification |
|---|---|
| trpo-kl — tldr L19, explain L23, Compare two policies in one state L24, Average over visits L36, A mean can hide a big change L44, worked L47 | Old-to-candidate Bernoulli KL for (.5,.5) vs (.3,.7) is .087177 nats; averaging it with a zero-change visit gives .04359. The finite-batch mean gives more weight to visited states. |
| trpo-score — tldr L64, explain L68, Compare an action with the usual return L69, Adjust for the new action probabilities L77, Use the old mix of visits L91, worked L94 | Defend/attack ratios .25/.5 and .75/.5 weight advantages −2,+2, giving surrogate 1 versus 0 at the old policy. Ratios adjust sampled action likelihoods, and the state distribution remains that of collected data. |
| trpo-search — tldr L122, explain L126, Propose a change to the policy L127, Check the full change, then try less L133, From the full step to the half step L139, figure/accessible description L144, What passing tells us L159, worked L162, Python L186 | At attack=.75, KL=.14384 exceeds .04. At .625 it is .03227 and surrogate=.5, so backtracking accepts the half step. Code printed .5. This sample cannot certify improvement everywhere. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
