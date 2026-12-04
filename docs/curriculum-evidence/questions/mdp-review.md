# mdp answer-field review

The [blind responses](mdp-blind.md) were recorded before opening the authored bank. Each row covers the solution and any authored feedback, options, rubrics or exemplars. The numeric grid check used the learner grader, independent arithmetic and neighboring submissions of ±0.01. No code items occur in this bank.

- `dx-rl-1` — Confirmed a versus b, c, d by individual submission. Policy alone varies. Success probability, score, and action availability are parts of the fixed task.
- `dx-rl-1b` — Confirmed a versus b, c, d by individual submission. A change from 0.1 to 0.4 concerns the chance of a destination. The reward, delay weight and states themselves can all be held fixed. The solution correctly says the tests suggest a change.
- `mdpp-state-basics` — Confirmed a versus b, c by individual submission. Markov sufficiency concerns the conditional joint law. Optimality needs a choice rule and information about consequences. A sufficient summary may discard past actions.
- `mdpp-task-why` — Confirmed b versus a, c by individual submission. Left against the wall consumes a nonterminal step. Moving right from tile 1 also costs a point, ruling out both a separate wall charge and a direction-specific sign.
- `mdpp-state-choice` — Confirmed c versus a, b by individual submission. Two identical tile/count pairs have distinct outcomes. Reward and preceding action need not recover energy.
- `mdpp-wall-state` — Blind answer 2 accepted.  Starting at 2, the two lefts reach 1 then 1. The right reaches 2.
- `mdpp-reward-meaning` — Confirmed b versus a, c by individual submission. Arrival indexing places reward 3 after action 2. One indexed reward is distinct from a cumulative return.
- `mdpp-terminal-mistake` — Confirmed c versus a, b by individual submission. Entering the terminal state ends this episode. Neither a wall penalty nor an automatic reversal applies afterward.
- `mdpp-coasting-state` — Confirmed a versus b, c by individual submission. Positions after braking differ when direction or speed differs. A target and previous reward can both remain constant.
- `mdpp-transition-basics` — Confirmed c versus a, b by individual submission. Conditioning fixes s and a. The uncertain quantity is the destination, so the probability is neither an initial-state probability nor an action choice.
- `mdpp-transition-why` — Confirmed a versus b, c by individual submission. Independent repetitions weight 10 and −1 by their frequencies. One attempt realizes one branch, and neither branch is delayed.
- `mdpp-transition-tool` — Confirmed b versus a, c by individual submission. 0.75×6−0.25×2=4. Equal weights give 2 and exchanging the weights gives 0. The calculation would work as a typed number.
- `mdpp-reward-template` — Blind answer 9 accepted. 11 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Independent grid formula (chance×goal−(10−chance)×cost)/10. Failure rewards carry a minus sign.
- `mdpp-average-meaning` — Confirmed c versus a, b by individual submission. An actual outcome is either 10 or −1. The number 7.8 is not an event probability or a possible single-step payout.
- `mdpp-wall-mistake` — Confirmed a versus b, c by individual submission. Slip and nonslip both stay at tile 1, so 0.2+0.8=1. There is still a next state.
- `mdpp-row-mistake` — Confirmed b versus a, c by individual submission. The row sums to 0.9. Moving left belongs to a different row, and the two destinations are mutually exclusive.
- `mdpp-delivery-template` — Blind answer 8.6 accepted. 8 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Independent grid formula (chance×bonus−(10−chance)×penalty)/10.
- `mdpp-discount-basics` — Confirmed b versus a, c by individual submission. Gamma changes weights with delay. It leaves action availability and destination probabilities fixed.
- `mdpp-discount-why` — Confirmed a versus b, c by individual submission. The third reward's exponent is 2, irrespective of tile number and movement probability.
- `mdpp-weight-rule` — Confirmed c versus a, b by individual submission. The exponent counts delays after the first reward. The other choices give one excess or one missing delay.
- `mdpp-weight-template` — Blind answer 9.72 accepted. 10 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Independent grid formula reward×factor^delay/10^delay. The move number is delay+1.
- `mdpp-zero-meaning` — Confirmed a versus b, c by individual submission. The first weight is the empty product, 1. Subsequent weights are zero, including a later terminal reward's weight.
- `mdpp-weight-mistake` — Confirmed b versus a, c by individual submission. A weight of 0.9 counts one delay. Counting the first step additionally gives three factors, and ignoring all delays gives 1.
- `mdpp-delay-neutral` — Confirmed c versus a, b by individual submission. Every exponent of 1 gives 1. Neither the action probabilities nor the available outcomes change.
- `mdpp-complete-task` — Confirmed c versus a, b by individual submission. With rewards fixed conditional on the transition, the reward rule completes the joint law. One trajectory or a policy cannot supply it.
- `mdpp-charger-weight` — Blind answer 2 accepted.  The third reward uses two factors of one half. The resulting amount is 2.
- `mdpp-explain` — Rubric state (required), transitions (required), rewards (required). The lesson's energy example supports the state criterion, and the transition step explicitly covers row normalization and transition rewards. The exemplar meets all three.
- `mdpp-recall-task-say` — Rubric situation (required), markov (required), battery (optional). Tile and energy determine whether a right move succeeds in the lesson. The exemplar supplies the required current situation and conditional sufficiency.
- `mdpp-recall-task-contrast` — Confirmed a versus b, c, d by individual submission. A transition contains the single-step record. A state or reward is only a component. Minor feedback issue in b: an episode can contain exactly one step; replace “many time steps” with “one or more time steps”.
- `mdpp-recall-task-formula` — Grader replay “r_{t+1}” accepted, “r_t” rejected. The exemplar indexes by time of receipt. The alternate typed form rₜ₊₁ is also explicitly included.
- `mdpp-recall-transitions-say` — Rubric chance (required), sum (required), deterministic (optional). The lesson distinguishes joint and marginal probabilities and illustrates one certain destination. The exemplar sums over rewards and normalizes across destinations.
- `mdpp-recall-transitions-contrast` — Confirmed a versus b, c, d by individual submission. For unequal probabilities and unequal rewards the mean lies strictly between the rewards, closer to the more frequent one. Reward size and occurrence are separate weights.
- `mdpp-recall-transitions-formula` — Independent expression q*g+(1-q)*c accepted. Wrong rule (1-q)*g+q*c rejected. With q=0 or 1 the mean equals c or g; for q=.25,g=8,c=−4 it equals −1.
- `mdpp-recall-discount-say` — Rubric weight (required), range (required), ends (optional). The discount step teaches the closed interval and both extreme cases. The exemplar states both required claims without relying on the optional example.
- `mdpp-recall-discount-contrast` — Confirmed a versus b, c, d by individual submission. The same penalty at the same delay has greater absolute contribution for larger gamma. The reward-rule distractor would have to change the penalty itself.
- `mdpp-recall-discount-formula` — Independent expression r*gamma^k accepted. Wrong rule gamma^(k+1)*r rejected. For k=0 the amount is r, including at gamma zero. At gamma=.5,k=2,r=8 it is 2.
- `mdpp-missing-transition-probability` — Blind answer 0.5 accepted.  The other action's row is irrelevant. The displayed masses leave exactly 0.5 for the third tile.
- `mdpp-motor-success-from-reward` — Blind answer 0.6 accepted.  The mean varies linearly from −2 to 8. Setting 10p−2=4 gives p=0.6.
- `mdpp-equal-penalty-weights` — Blind answer 0.4 accepted.  Equating −4 and −25γ² gives γ=0.4. The discount domain removes the negative root.

## Independent repair recheck

Replayed every option of `mdpp-recall-task-contrast`. The grader still accepts a alone. Selecting b returns the revised feedback acknowledging one-action episodes. For an agent that moves once directly to a terminal state, the episode comprises that single transition, so the feedback now fits the counterexample.
