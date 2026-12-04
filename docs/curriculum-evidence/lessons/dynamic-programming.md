# Dynamic programming

[Sutton and Barto, ch. 4, policy evaluation, policy improvement and value iteration](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| dp-evaluate — tldr L18, explain L22, Keep the policy fixed L23, Update one estimate per state L27, figure/accessible description L40, Know when to stop L53, worked L56 | Given a model, an always-publish policy has terminal reward 2 at Draft and 6 at Checked. After one sweep from zero these are already fixed policy values. |
| dp-improve — tldr L80, explain L84, Score each available action L85, Improve the policy and check for changes L93, figure/accessible description L102, worked L113 | Checking Draft has value 0+.5×6=3 under the current continuation, exceeding immediate publication at 2. Improving the first action can thus improve the evaluated policy. |
| dp-maximize — tldr L135, explain L139, Compare action scores L140, figure/accessible description L149, Compare policy and value iteration L165, Limitations L171, worked L174, Python L191 | Under synchronous value iteration, Draft is 2 in the first sweep and 3 in the next; Checked stays 6. Code printed 3.0 and check. Old-table vs in-place updates can give different intermediate sweeps. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
