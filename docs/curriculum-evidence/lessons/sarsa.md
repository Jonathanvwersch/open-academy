# SARSA

[Sutton and Barto, ch. 6, on-policy TD control and Expected SARSA](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| sarsa-next-action — tldr L20, explain L24, The next action sets the target L25, Change one entry L35, worked L46 | With sampled Lite at value 2, immediate reward 1, γ=.5, target=2 and TD error=−2. From estimate 4, α=.5 gives 3. Terminal transitions omit successor action value. |
| sarsa-policy-targets — tldr L67, explain L71, The rule you follow and the rule you score L72, When exploration changes the value of a route L78, When finishing is worth more L89, worked L94 | The exploratory policy chooses Pro with .75 and Lite with .25, so the expected SARSA target is .75×6+.25×(−6)=3; the maximized target is 6. Individual sampled targets can differ. |
| sarsa-carry-action — tldr L115, explain L119, Choose, update, then use the choice L120, A request that comes back for editing L124, figure/accessible description L129, worked L145, Python L156 | Self-transition with Edit next yields target −2+.5×4=0 and updated value 2. The carried action remains Edit even though the update alters the ranking. The code printed edit 2.0. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L180 | sarsa-next-action | SARSA evaluates the next action actually selected by its behavior policy. Terminal targets exclude a bootstrap value. |
| Bullet 2, L181 | sarsa-next-action | An update with 0<η<1 interpolates between the current entry and its target. |
| Bullet 3, L182 | sarsa-policy-targets | A non-greedy sampled next action can give SARSA a lower target than Q-learning’s max, demonstrating their policy distinction. |
| Bullet 4, L183 | sarsa-carry-action | Resampling after the update would disconnect the target action from the next executed action in the described SARSA loop. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/sarsa.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For a sampled next action whose Q is 1 and an unselected action whose Q is 4, a nonterminal SARSA update uses r+γ, whereas greedy backup uses r+4γ.

- Opening L13 (“SARSA is a reinforcement learning algorithm…”) → sarsa-next-action, L27 (“In Q-learning, we used a target , a number to move an estimate…”).
- Opening L15 (“Say an agent routes requests between language…”) → sarsa-policy-targets, L76 (“With epsilon-greedy, the agent picks uniformly from the…”).
- Recap L7, monte-carlo-td. MC uses the sampled remaining return. One-step TD replaces that tail with the next-state estimate, dropping the bootstrap after genuine termination. [Prerequisite lesson](../../../content/lessons/monte-carlo-td.yaml).
- Recap L9, q-learning. For a nonterminal transition the target is r+γ max_a Q(s′,a); for a terminal transition it is r. A step of size α moves the sampled entry α times its target error. [Prerequisite lesson](../../../content/lessons/q-learning.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| sarsa-next-action | L21 → L29, L22 → L27, L23 → L45 | No embedded SVG |
| sarsa-policy-targets | L68 → L74, L69 → L74, L70 → L74 | No embedded SVG |
| sarsa-carry-action | L116 → L144, L117 → L144, L118 → L152 | L129, Three steps in order: after Edit returns to Draft, choose Edit while… (visible labels include Choose Edit while its…, Update the Draft, Edit…, Use the chosen Edit on…) |
