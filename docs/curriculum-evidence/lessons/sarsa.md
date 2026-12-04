# SARSA

[Sutton and Barto, ch. 6, on-policy TD control and Expected SARSA](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| sarsa-next-action — tldr L20, explain L24, The next action sets the target L25, Change one entry L35, worked L46 | With sampled Lite at value 2, immediate reward 1, γ=.5, target=2 and TD error=−2. From estimate 4, α=.5 gives 3. Terminal transitions omit successor action value. |
| sarsa-policy-targets — tldr L67, explain L71, The rule you follow and the rule you score L72, When exploration changes the value of a route L78, When finishing is worth more L89, worked L94 | The exploratory policy chooses Pro with .75 and Lite with .25, so the expected SARSA target is .75×6+.25×(−6)=3; the maximized target is 6. Individual sampled targets can differ. |
| sarsa-carry-action — tldr L115, explain L119, Choose, update, then use the choice L120, A request that comes back for editing L124, figure/accessible description L129, worked L145, Python L156 | Self-transition with Edit next yields target −2+.5×4=0 and updated value 2. The carried action remains Edit even though the update alters the ranking. The code printed edit 2.0. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
