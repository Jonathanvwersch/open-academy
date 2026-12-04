# Dynamic programming

[Sutton and Barto, ch. 4, policy evaluation, policy improvement and value iteration](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| dp-evaluate — tldr L18, explain L22, Keep the policy fixed L23, Update one estimate per state L27, figure/accessible description L40, Know when to stop L53, worked L56 | Given a model, an always-publish policy has terminal reward 2 at Draft and 6 at Checked. After one sweep from zero these are already fixed policy values. |
| dp-improve — tldr L80, explain L84, Score each available action L85, Improve the policy and check for changes L93, figure/accessible description L102, worked L113 | Checking Draft has value 0+.5×6=3 under the current continuation, exceeding immediate publication at 2. Improving the first action can thus improve the evaluated policy. |
| dp-maximize — tldr L135, explain L139, Compare action scores L140, figure/accessible description L149, Compare policy and value iteration L165, Limitations L171, worked L174, Python L191 | Under synchronous value iteration, Draft is 2 in the first sweep and 3 in the next; Checked stays 6. Code printed 3.0 and check. Old-table vs in-place updates can give different intermediate sweeps. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L226 | dp-evaluate | Holding the action distribution fixed makes the backup an expectation over that policy and transition model. |
| Bullet 2, L227 | dp-improve | Evaluating each candidate first action using the old policy values gives a greedy improvement step. |
| Bullet 3, L228 | dp-maximize | Taking the maximum inside the Bellman backup removes the fixed policy average. A final greedy pass compares action values. |
| Bullet 4, L229 | dp-evaluate, dp-improve, dp-maximize | Each update sums modeled transition probabilities times a reward-plus-value target, unlike a single sampled TD update. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/dynamic-programming.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For a fixed action with two equiprobable outcomes, average their r+γV values. A control backup chooses the best action after that averaging.

- Opening L11 (“In reinforcement learning, dynamic programming…”) → dp-evaluate, L35 (“Here V_k(s) is the estimate for state s after k sweeps, r is the…”).
- Opening L13 (“A classifier might label “I can't sign in” as…”) → dp-evaluate, L25 (“Policy evaluation computes the state value function for a fixed…”).
- Recap L7, value-functions. Vπ(s) averages r+γVπ(s′) under the policy and environment law. Qπ(s,a) instead conditions the first action and follows π thereafter. [Prerequisite lesson](../../../content/lessons/value-functions.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| dp-evaluate | L19 → L55, L20 → L31, L21 → L35 | L40, The policy publishes from Draft for 2 points and from Checked for 6… (visible labels include Draft, Value 0, Check: 0 points) |
| dp-improve | L81 → L87, L82 → L91, L83 → L97 | L102, Evaluate the current policy to get its value table. Improve the… (visible labels include Policy, Value table, Evaluate, Improve: repeat if…) |
| dp-maximize | L136 → L185, L137 → L167, L138 → L163 | L149, Draft starts at 0 and rises to 2 on sweep one and 3 on sweep two.… (visible labels include Start, 2, 6) |
