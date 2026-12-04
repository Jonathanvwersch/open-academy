# dynamic-programming answer-field review

The [blind responses](dynamic-programming-blind.md) were recorded before opening the authored bank. Each row covers the solution and any authored feedback, options, rubrics or exemplars. The numeric grid check used the learner grader, independent arithmetic and neighboring submissions of ±0.01. The code checks are recorded on their exercise rows.

- `dp-evaluate-basics` — Confirmed a versus b, c by individual submission. Fix the action rule and include future rewards. Either optimizing over policies or counting only the next reward answers a different question.
- `dp-evaluate-worked` — Confirmed a versus b, c by individual submission. Checked can change in a sweep, but the Draft publish action terminates and never reaches it.
- `dp-evaluate-template` — Blind answer 7 accepted. 12 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. For all rewards and review estimates the deterministic target is (2r+v)/2.
- `dp-evaluate-stop` — Confirmed a versus b, c by individual submission. Changes have magnitudes .2 and .05. The maximum exceeds .1 regardless of the larger change being negative.
- `dp-evaluate-random` — Blind answer 4.5 accepted.  The two returns in the backup are 3 and 5; their weighted average is 4.5.
- `dp-evaluate-snapshot` — Confirmed a versus b, c by individual submission. Aliasing exposes earlier writes to later iterations. It imposes no successor-update scheduling requirement.
- `dp-improve-basics` — Confirmed a versus b, c by individual submission. The policy is improved by comparing old-policy Q values for possible first moves. Immediate reward alone misses beneficial continuations.
- `dp-improve-worked` — Confirmed a versus b, c by individual submission. Conditional value from Checked is defined even when the policy started in Draft never takes check. Checking pays zero before the later publishing reward.
- `dp-improve-template` — Blind answer 7 accepted. 15 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. The score gap is (2c+v−4)/2. The old terminal action contributes exactly 2.
- `dp-improve-tie` — Confirmed a versus b, c by individual submission. Retaining an existing maximizer is a deterministic tie rule. Replacing it simply because another matches admits repeated switches.
- `dp-improve-branch` — Blind answer 1 accepted.  Equal-probability successor values give 8, discounted to 4; the baseline is 3.
- `dp-improve-repeat` — Confirmed a versus b, c by individual submission. Changing an action can affect values in every state upstream. Another comparison using the stale value table is not exact policy iteration.
- `dp-maximize-basics` — Confirmed a versus b, c by individual submission. The value is the maximum over expected action targets; neither average over actions nor max of immediate rewards generally gives that number.
- `dp-maximize-worked` — Confirmed a versus b, c by individual submission. With zero initialization the continuation contributes 0 in sweep 1 and 3 in sweep 2. No reward or discount parameters change.
- `dp-maximize-template` — Blind answer 9 accepted. 10 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. For every allowed draw take max(2b+12,2r+v)/2. Tiny grammar issue at r=1: rendered wording “1 points”.
- `dp-maximize-code` — Blind answer 4 accepted.  Executed the displayed Python. Actual stdout is “4.0”, numerically equal to the key 4. The old cache is 4 when reuse is scored.
- `dp-maximize-outcomes` — Blind answer 4 accepted.  Compare 4 to the stochastic expected payout of 2.5. Choosing the best individual sample outcome would incorrectly yield 10.
- `dp-maximize-readout` — Confirmed a versus b, c by individual submission. Final values need not encode action names. Rescore actions using the converged table and retain a maximizer.
- `dp-review-model` — Confirmed a versus b, c by individual submission. By linearity only the mean reward and the destination probabilities are needed for the expectation of the sum. Neither solved optimal actions nor a pretrained value function is required.
- `dp-review-policy-values` — Confirmed a versus b, c by individual submission. The model can remain fixed when a new policy visits a different distribution of destinations.
- `dp-review-loop` — Blind answer 3 accepted.  The one-step replacement is 2+.25×4=3. This is a sweep, distinct from solving the fixed point.
- `dp-review-run` — Blind answer 8 accepted.  Max(7,−1+.5×18)=8.
- `dp-review-terminal` — Confirmed a versus b, c by individual submission. Explicit terminal zero supports subsequent dictionary lookup; assigning the entry payout again double-counts it.
- `dp-review-stop` — Confirmed a versus b, c by individual submission. Aliasing before computing the difference forces zero difference. Raising the threshold or counting differences cannot recover overwritten data.
- `dp-explain-iterations` — Rubric fixed (required), choose (required), backup (required). The three steps teach the rubric's fixed policy, action choice from evaluated values, and maximizing backup. The exemplar assigns each operation to the proper table.
- `dp-evaluate-recall-say` — Rubric value (required), fixed (required). The evaluation step's publish policy illustrates both required claims. The continuing example distinguishes convergence from exact finite stopping.
- `dp-evaluate-recall-contrast` — Confirmed a versus b, c by individual submission. Deployed policy values account for the policy's actual choices. The best action or optimal return can differ.
- `dp-evaluate-recall-formula` — Independent expression r+g*v accepted. Wrong rule g*(r+v) rejected. For g=0 the target is r. With g=.5,r=2,v=10 it is 7.
- `dp-improve-recall-say` — Rubric first (required), best (required). The old policy continuation in the improvement example supplies both criteria, and a maximizing action need not be unique. The exemplar could state explicitly that the score is an expectation, matching the first rubric criterion.
- `dp-improve-recall-contrast` — Confirmed a versus b, c by individual submission. Stability requires every current state choice to attain the maximum under its own policy values. Stable immediate rewards or one stable start state cannot establish it.
- `dp-improve-recall-formula` — Independent expression b+g*v-a-g*u accepted. Wrong rule a+g*u-b-g*v rejected. Each successor belongs to a specific first action. At g=0 the gap simplifies to b−a.
- `dp-maximize-recall-say` — Rubric store (required), choose (required). The final worked Python loop rescores action names by the final state table. This implements both rubric criteria; the scalar maximum alone does not identify an action.
- `dp-maximize-recall-contrast` — Confirmed a versus b, c by individual submission. A maximizing backup directly improves value estimates. Averaging evaluates a policy, and a readout-only greedy pass leaves the table fixed.
- `dp-maximize-recall-formula` — Independent expression max(a+g*u,b+g*v) accepted. Wrong rule max(a,b)+g*max(u,v) rejected. Compare complete paired action scores. For a=5,b=0,u=0,v=6,g=.5 the value is 5; mixing the best reward with the other action’s successor yields 8.

## Independent repair recheck

Rendered the seed-1 indexing exercise again. The large-index reward reads “a reward of 1”, the common unit is points, and the maximum is still 9. All ten legal parameter combinations passed the independent numeric and adjacent-answer checks. The revised `dp-improve-recall-say` exemplar now states expected return, continuation under the old policy, and selection of a maximizer. Both required criteria are explicit.
