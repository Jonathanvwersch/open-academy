# sarsa answer-field review

The [blind responses](sarsa-blind.md) were recorded before opening the authored bank. Each row covers the solution and any authored feedback, options, rubrics or exemplars. The numeric grid check used the learner grader, independent arithmetic and neighboring submissions of ±0.01. The Python traces were executed and are recorded on their exercise rows.

- `sarsa-target-basics` — Confirmed c versus a, b by individual submission. The reached-state action selected by the policy supplies the continuation. The old action identifies the updated entry; maximizing would be Q-learning.
- `sarsa-target-self-explain` — Confirmed a versus b, c by individual submission. Lite actually follows sending the draft. Pro has the larger estimate but does not supply the observed policy choice here.
- `sarsa-target-terminal` — Blind answer 5 accepted.  Terminal target 8 moves old 2 to 5 at a half step.
- `sarsa-target-template` — Blind answer 1.5 accepted. 6 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Independent formula (6q+2r+v)/8. Replacing v by 12 takes a max over an unchosen action.
- `sarsa-target-wrong-entry` — Confirmed b versus a, c by individual submission. The skip pair in the old state produced the reward. The label pair in the new state supplies the bootstrap term only.
- `sarsa-target-finishing` — Blind answer 1.5 accepted.  The current transition continues even though a later Submit will finish. The nonterminal target equals 2+.5(−4)=0.
- `sarsa-policy-basics` — Confirmed c versus a, b by individual submission. Shared data do not give identical target policies. SARSA samples the continuation according to epsilon-greedy; Q-learning maximizes.
- `sarsa-policy-self-explain` — Confirmed b versus a, c by individual submission. Lite's selection does not change the lookup of Pro's maximum value 6. Expected SARSA would average using action probabilities.
- `sarsa-policy-agreement` — Confirmed b versus a, c by individual submission. Positive discount makes equality equivalent to the chosen Q equaling the largest Q, including ties. Old-value agreement says nothing about this comparison.
- `sarsa-policy-gap-template` — Blind answer 5 accepted. 5 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. The shared immediate reward cancels and the difference of continuation values is halved on all legal draws.
- `sarsa-policy-ranking` — Confirmed c versus a, b by individual submission. Exploration selects the worse model .25 of the time. Sending then scores 4, below Finish's 5; greedy continuation scores 8.
- `sarsa-policy-transfer` — Blind answer 6.2 accepted.  Probabilities .6,.2,.2 yield expected next value 8.4. Reward plus half that value is 6.2.
- `sarsa-loop-basics` — Confirmed a versus b, c by individual submission. The reached state determines admissible actions. The sampled action is needed before updating.
- `sarsa-loop-self-explain` — Confirmed b versus a, c by individual submission. The already selected Edit is carried forward. Same-state return neither forces repeating an action nor changes the greedy ordering by convention.
- `sarsa-loop-carry` — Confirmed b versus a, c by individual submission. Redrawing in Review could differ from Escalate. Use the stored pair.
- `sarsa-loop-terminal-code` — Blind answer 3 accepted.  Ran Python. The terminal target is 9 and old 1 moves by 2, printing 3.0.
- `sarsa-loop-template` — Blind answer 5 accepted. 6 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Independent formula (3q+2r)/4. Revise is greedy on the old table and the state revisiting itself makes timing material.
- `sarsa-loop-transfer` — Blind Fast accepted. Opposite action rejected. Ran Python. Fast is selected at 6 and drops to 3, below Batch's 5. The saved action still prints Fast.
- `sarsa-review-greedy` — Confirmed a versus b, c by individual submission. Equal maximizers share a value even under different tie-breaking. The target needs that scalar, not the identity of the action.
- `sarsa-review-zero-discount` — Confirmed c versus a, b by individual submission. Both continuation terms vanish at γ=0. The observed immediate reward remains.
- `sarsa-review-update` — Blind answer -0.5 accepted.  Target 1 lies three above −2; adding half the difference gives −.5.
- `sarsa-review-compared-target` — Blind answer 1.5 accepted.  Both comparisons use reward 3. Difference of the targets 7 and 5.5 is 1.5.
- `sarsa-review-terminal-loop` — Confirmed a versus b, c by individual submission. There is no available terminal-state action in this table. The preceding action must receive its final reward.
- `sarsa-review-table-key` — Blind answer 5 accepted.  Ran Python: the code reads review=8, sets target 6, and changes send from 4 to 5.
- `sarsa-recall-target-say` — Rubric target (required), choice (required). The target step teaches the reward, discounted selected Q, and policy choice at the reached state. Both required claims occur in the exemplar.
- `sarsa-recall-target-contrast` — Confirmed b versus a, c by individual submission. The old estimate supplies the left side, and a next-state max is inapplicable at termination. Target equals final reward.
- `sarsa-recall-target-formula` — Independent expression q+e*(r+g*v-q) accepted. Wrong rule q+e*(r+v-q) rejected. The selected successor v receives g, and the entire prediction error receives e. At e=1 the result is r+gv.
- `sarsa-recall-policy-say` — Rubric same-policy (required), sampled-action (required). The policy step contrasts which policy generates experience and which it evaluates. Its exemplar states the defining equality and the sampled next action.
- `sarsa-recall-policy-contrast` — Confirmed c versus a, b by individual submission. The learned continuation selects a maximizing action. Uniform and ε-greedy sampling can both differ from this rule.
- `sarsa-recall-policy-roles` — Confirmed b versus a, c by individual submission. Behavior names the policy role used to obtain data. Greedy describes one action rule, not the data-generation role.
- `sarsa-recall-loop-say` — Rubric choose (required), carry (required). The loop step's self-transition traces the ordering and the preservation of the chosen action. Exemplar meets both requirements.
- `sarsa-recall-loop-contrast` — Confirmed a versus b, c by individual submission. Update then stop. An extra action is undefined and stopping without updating wastes the terminal reward.
- `sarsa-recall-loop-redraw` — Confirmed c versus a, b by individual submission. Changing action rankings can change the greedy choice when the reached state is also the updated state. The realized next state is fixed.
- `sarsa-final-explain` — Rubric sarsa (required), q-learning (required), carry (required). The target, on-policy and loop sections teach all three required comparisons. The exemplar includes immediate reward and proper discount as well as the two kinds of continuation.
