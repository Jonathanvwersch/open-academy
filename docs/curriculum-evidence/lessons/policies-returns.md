# Policies and returns

[Sutton and Barto, ch. 3, goals and rewards, returns, policies and value functions](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| pr-choose-actions — tldr L16, explain L20, A rule for choosing moves L21, figure/accessible description L30, Allowing random choices L46, worked L63 | Right-action probabilities 1,.8,.5 imply left-action probabilities 0,.2,.5 respectively because there are two legal actions. Deterministic policies are a special case. |
| pr-add-rewards — tldr L83, explain L87, Rewards arrive after actions L88, figure/accessible description L95, A score for the remaining trip L108, Score what remains after one move L124, worked L127 | For −1,−1,10 discounted at .9, G₂=10, G₁=8 and G₀=6.2; G_t=r_(t+1)+γG_(t+1) matches the trajectory timeline. |
| pr-weight-delay — tldr L163, explain L168, The same trip with different weights L169, Delayed gains and penalties L181, What one run can tell you about a policy L191, Discounting a run that never ends L204, worked L218 | Changing γ to 0,.9,1 gives −1,6.2,8. Discounting affects delayed rewards more. Undiscounted return is finite for this terminating episode. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
