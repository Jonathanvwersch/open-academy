# Value functions

[Sutton and Barto, ch. 3, Bellman expectation and optimality equations](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| vf-state-value — tldr L18, explain L22, Returns from different starting tiles L23, Adding up the reward to come L31, figure/accessible description L47, Write the expected return L75, Values depend on the policy L83, worked L95 | Always right gives values 6.2,8,10,0. With .75 right at tile 3 and a left detour returning to it, v=.75×10+.25×(−1+.9×(−1+.9v)), yielding v≈8.809. The calculation allows repeated visits. |
| vf-action-value — tldr L120, explain L124, Asking about one move L125, Two moves from tile 2 L131, figure/accessible description L136, The action value L159, Combine action values into a state value L174, worked L185 | Action value conditions on the first action and then follows the policy. At 1, right gives 6.2; left self-loop gives −1+.9×6.2=4.58. State value averages action values under the policy. |
| vf-bellman-expectation — tldr L208, explain L212, One step plus the rest L213, The Bellman expectation equation L219, One Bellman backup L227, figure/accessible description L234, worked L255 | At tile 2 the two targets are 7.1 and 3.5. Averaging under weights .8,.2 gives 6.38. A backup computed on current estimates need not already be a fixed point. |
| vf-bellman-optimality — tldr L288, explain L292, Compare the expected returns L293, The Bellman optimality equation L297, Backups that spread the reward L307, Reading off the best move L331, worked L342 | Maximizing over actions yields successive synchronous tables (−1,−1,10), (−1.9,8,10), (6.2,8,10); a repeat leaves them fixed. Summing stochastic outcomes belongs inside the action comparison. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
