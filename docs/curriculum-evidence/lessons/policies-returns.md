# Policies and returns

[Sutton and Barto, ch. 3, goals and rewards, returns, policies and value functions](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| pr-choose-actions — tldr L16, explain L20, A rule for choosing moves L21, figure/accessible description L30, Allowing random choices L46, worked L63 | Right-action probabilities 1,.8,.5 imply left-action probabilities 0,.2,.5 respectively because there are two legal actions. Deterministic policies are a special case. |
| pr-add-rewards — tldr L83, explain L87, Rewards arrive after actions L88, figure/accessible description L95, A score for the remaining trip L108, Score what remains after one move L124, worked L127 | For −1,−1,10 discounted at .9, G₂=10, G₁=8 and G₀=6.2; G_t=r_(t+1)+γG_(t+1) matches the trajectory timeline. |
| pr-weight-delay — tldr L163, explain L168, The same trip with different weights L169, Delayed gains and penalties L181, What one run can tell you about a policy L191, Discounting a run that never ends L204, worked L218 | Changing γ to 0,.9,1 gives −1,6.2,8. Discounting affects delayed rewards more. Undiscounted return is finite for this terminating episode. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L259 | pr-choose-actions | A deterministic policy is a one-action point mass; a stochastic action row sums to one on allowed actions. |
| Bullet 2, L260 | pr-add-rewards | Repeated substitution in the return recursion gives the next reward multiplier one and the later multipliers γ,γ² and so on. |
| Bullet 3, L261 | pr-weight-delay | At γ=0 all terms after the first vanish. At γ=1 finite-episode rewards enter equally. |
| Bullet 4, L262 | pr-add-rewards, pr-weight-delay | One trajectory has one return. Policy evaluation weights all possible returns by their trajectory probabilities. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/policies-returns.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With γ=.5 and next rewards 1,2,4, return is 1+1+1=3. A policy assigns probabilities to available actions in a state.

- Opening L11 (“A policy tells an agent , the program making…”) → pr-choose-actions, L25 (“In our four-tile game, the program making decisions is the agent…”).
- Recap L7, mdp. Specifying P(s′,r|s,a) fixes the next outcome law given s,a. Earlier history can matter in a partially observed representation. [Prerequisite lesson](../../../content/lessons/mdp.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pr-choose-actions | L17 → L42, L18 → L52, L19 → L42 | L30, A game level with four tiles numbered 1 to 4 from left to right. The… (visible labels include 1, 4, end) |
| pr-add-rewards | L84 → L110, L85 → L112, L86 → L110 | L95, A game run at times 0, 1, 2 and 3: the character starts on tile 1 and… (visible labels include t = 0, tile 3, end) |
| pr-weight-delay | L164 → L196, L165 → L179, L166 → L171, L167 → L202 | No embedded SVG |
