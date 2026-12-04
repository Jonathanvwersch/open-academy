# reward-models grader review

[Recorded blind answers](reward-models-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `lab-post-training-reward-offset` — Submitted a, b, c. Only a earned credit. Field review: Both reward differences are .5, so their sigmoid probabilities agree.
- `rm-comparisons-basics` — Submitted a, b, c. Only a earned credit. Field review: The reward model scores one prompt/response pair with a scalar. Generation and token distributions belong to the policy.
- `rmp-count-self-explain` — Submitted a, b, c. Only a earned credit. Field review: The complete ranking has unordered response pairs once each, so P beating Q was already stored.
- `rmp-why-compare` — Submitted a, b, c. Only a earned credit. Field review: Different calibrations can preserve the same ordering. A single pair conveys neither a rating difference nor universal agreement.
- `rmp-pair-record` — Submitted a, b, c. Only a earned credit. Field review: Chosen first means B precedes A in the pair.
- `rmp-pairs-template` — Blind 21. Checked 6 legal parameter combinations with adjacent submissions ±0.01 and 6 authored wrong-answer feedback submissions. Field review: Seven choose two equals 7*6/2.
- `rmp-raters-agree` — Submitted a, b, c. Only a earned credit. Field review: Both raters rank A above B. Store two pairwise judgments rather than averaging incomparable rating scales.
- `rmp-how-much-better` — Submitted a, b, c. Only a earned credit. Field review: A preference label gives only the ordering, not a cardinal gap.
- `rmp-robot-pour` — Blind 16. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: The prompt-specific rankings yield 10+6 pairs; do not compare drafts from different prompts.
- `rm-bradley-terry-basics` — Submitted a, b, c. Only a earned credit. Field review: Preference for A over B is modeled as sigmoid(rA-rB).
- `rmp-difference-self-explain` — Submitted a, b, c. Only a earned credit. Field review: The two outcomes are exhaustive when ties are excluded, and sigmoid(-x)=1-sigmoid(x).
- `rmp-equal-rewards` — Blind 0.5. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: Equal scores give difference zero, sigmoid(0)=.5.
- `rmp-other-choice` — Blind 0.27. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: sigmoid(-1)=.26894.
- `rmp-bt-template` — Blind 0.95. Checked 20 legal parameter combinations with adjacent submissions ±0.01 and 20 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/20 cases. Field review: sigmoid(3)=.952574.
- `rmp-shift` — Submitted a, b, c. Only a earned credit. Field review: Adding a shared constant cancels in the reward difference.
- `rmp-match-raters` — Submitted a, b, c, d. Only a earned credit. Field review: log(.73/.27) is approximately 1.
- `rmp-robot-grasp` — Blind 0.95. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: A minus C gives 3, so the probability is .95257. B is irrelevant.
- `rm-preference-loss-basics` — Submitted a, b, c. Only a earned credit. Field review: A large positive winner-minus-loser difference drives its sigmoid toward one and negative log toward zero.
- `rmp-slopes-self-explain` — Submitted a, b, c. Only a earned credit. Field review: Increasing one reward has the same difference effect as decreasing the other, giving opposite slopes everywhere.
- `rmp-loss-equal` — Blind 0.69. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: -ln(.5)=.693147.
- `rmp-loss-template` — Blind 0.13. Checked 11 legal parameter combinations with adjacent submissions ±0.01 and 11 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/11 cases. Field review: ln(1+exp(-2))=.126928.
- `rmp-slope-template` — Blind 0.12. Checked 12 legal parameter combinations with adjacent submissions ±0.01 and 24 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/12 cases. Field review: Derivative with respect to loser is 1-sigmoid(2)=.1192.
- `rmp-right-order` — Submitted a, b, c. Only a earned credit. Field review: At finite difference 3, the gradient is small but nonzero and descent further separates the two scores.
- `rmp-length` — Submitted a, b, c. Only a earned credit. Field review: If labelers repeatedly favor length even at equal quality, learning to predict the labels can encode a length bias.
- `rmp-robot-loss` — Blind 0.73. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: At equal scores gradients are -.5 and +.5, so descent at rate 1 produces gap 1. Its sigmoid is .73106.
- `rm-explain-reward-model` — Required comparisons, bradley-terry, loss. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The logistic loss trains relative rankings and a shared reward offset cancels.
- `rmp-recall-pairs-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: A single ordinal judgment does not measure how much better one is.
- `rmp-recall-pairs-contrast` — Submitted a, b, c. Only a earned credit. Field review: One prompt and two ordered responses give the paired label. A demonstration alone lacks the rejected alternative.
- `rmp-recall-pairs-formula` — Accepted k*(k-1)/2 and (k*(k-1)/2)+0. Rejected k*(k+1)/2. Field review: Each unordered pair appears once with the higher-ranked response marked as chosen.
- `rmp-recall-probability-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Absolute reward levels cancel from odds.
- `rmp-recall-probability-contrast` — Submitted a, b, c. Only c earned credit. Field review: The shared shift preserves the gap, while unilateral shifts change it.
- `rmp-recall-probability-formula` — Accepted 1/(1+exp(rB-rA)) and (1/(1+exp(rB-rA)))+0. Rejected 1/(1+exp(rA-rB)). Field review: This is sigmoid(rA-rB), so higher rA increases the probability.
- `rmp-recall-loss-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The scores enter only through their difference.
- `rmp-recall-loss-contrast` — Submitted a, b, c. Only b earned credit. Field review: The observed label is a win for the chosen response. Negative log applies to the modeled probability, not the raw score.
- `rmp-recall-loss-formula` — Accepted log(1+exp(rl-rw)) and (log(1+exp(rl-rw)))+0. Rejected log(1+exp(rw-rl)). Field review: Negative log of the winning sigmoid equals this softplus of loser minus winner.
