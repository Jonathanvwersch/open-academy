# rl-verifiable-rewards grader review

[Recorded blind answers](rl-verifiable-rewards-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `rlvr-checker-basics` — Submitted a, b, c, d. Only a earned credit. Field review: A specified program checks outputs against a reference or tests. A learned scorer and a human preference are different sources of reward.
- `rlvr1-worked-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: The example's parser needs a labeled answer line; the right number in the working is insufficient.
- `rlvr1-which-checkable` — Submitted a, b, c, d. Only a earned credit. Field review: The multiplication problem has an objectively checkable result and output format.
- `rlvr1-code-tests` — Blind 0. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: The fifth output 20 differs from 25, so an all-tests rule fails.
- `rlvr1-format-zero` — Submitted a, b, c, d. Only a earned credit. Field review: A correct number can still fail extraction, so zero alone does not diagnose mathematical reasoning.
- `rlvr1-kl-checker` — Blind 0.55. Checked 15 legal parameter combinations with adjacent submissions ±0.01 and 15 authored wrong-answer feedback submissions. Field review: Passing reward 1 minus .1*(-1.5+6)=.55.
- `rlvr1-robot` — Submitted a, b, c, d. Only a earned credit. Field review: Check both exact line count and the required prefix on each line.
- `rlvr-reward-code-basics` — Submitted a, b, c, d. Only a earned credit. Field review: An outcome checker extracts the final answer and scores against a known reference.
- `rlvr2-worked-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: The explicit trailing-character strip removes the full stop following 12.
- `rlvr2-code-read` — Blind 0.0. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The lowercase answer: fails the case-sensitive prefix check, yielding None rather than 12. Python replay printed 0.0 on the supplied inputs.
- `rlvr2-code-complete` — Accepted blind startswith and equivalent startswith. Rejected endswith. All 1 authored spellings accepted. Field review: Recognize the exact prefix at the beginning of a line. Executed all 1 accepted spellings in Python. Each produced 4 for the last labeled answer and None for a lowercase label.
- `rlvr2-anywhere` — Submitted a, b, c, d. Only a earned credit. Field review: A substring match can reward a list of guesses even when the final answer is incorrect.
- `rlvr2-last-line` — Blind 1.0. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Reverse traversal finds the final matching line Answer: 4 first. Python replay printed 1.0 on the supplied inputs.
- `rlvr2-reward-to-r` — Blind 0.8. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: Extraction strips the period; 1-.2*(-1.5+2.5)=.8.
- `rlvr2-tests-code` — Blind 0.0. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The doubling function gives 6 rather than 9 for input 3, so not every test passes. Python replay printed 0.0 on the supplied inputs.
- `rlvr-group-advantage-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Within-prompt group mean centers the rewards prior to standard-deviation scaling.
- `rlvr3-worked-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Population variance averages the four squared deviations across the entire specified group.
- `rlvr3-mean-baseline` — Blind 0.77. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: Five of eight succeed; a success's standardized score is sqrt(3/5)=.7745967.
- `rlvr3-binary-template` — Blind 2.65. Checked 20 legal parameter combinations with adjacent submissions ±0.01 and 40 authored wrong-answer feedback submissions. Unrounded calculation received credit on 2/20 cases. Field review: For one success in eight, standardized success reward is sqrt(7).
- `rlvr3-all-same` — Submitted a, b, c, d. Only a earned credit. Field review: Equal scores center to zero, so under the stated standard convention the group's reward provides no relative update.
- `rlvr3-wrong-std` — Submitted a, b, c, d. Only a earned credit. Field review: Variance is the mean, so divide the centered squared sum by four before the square root.
- `rlvr3-reinforce-step` — Blind 0.1. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: Success fraction .2 gives SD .4 and success advantage 2. Update .1*.5*2=.1.
- `rlvr3-code-fractions` — Blind 1.41. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: Mean 4, variance 2, so standardized (6-4)/sqrt(2)=1.414.
- `rlvr-grpo-update-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Under final-only rewards each token uses its own answer's group advantage.
- `rlvr4-worked-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Negative advantage makes min select -.8 over -.7; clipping limits the favorable movement of a negative-advantage action.
- `rlvr4-token-advantage` — Blind -0.5. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: All 30 tokens inherit the same scalar answer advantage.
- `rlvr4-clip-template` — Blind -1.1. Checked 12 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Current/old ratio 1.1 lies within the [.8,1.2] band, giving -1.1.
- `rlvr4-no-critic` — Submitted a, b, c, d. Only a earned credit. Field review: Group statistics replace a learned critic, and explicit checking replaces the learned reward model.
- `rlvr4-never-correct` — Submitted a, b, c, d. Only a earned credit. Field review: SFT can make successes possible. Without passing examples every sampled binary reward matches and centered advantages vanish.
- `rlvr4-kl-reason` — Submitted a, b, c, d. Only a earned credit. Field review: KL restrains policy drift without changing the checker's score or the old sampling probabilities.
- `rlvr4-robot-task` — Blind -1.73. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: Mean .75 and SD sqrt(.1875) give standardized failure -sqrt(3).
- `rlvr1-recall-explain` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Objective grading still depends on correctly specifying the check.
- `rlvr1-recall-contrast` — Submitted a, b, c, d. Only a earned credit. Field review: The program computes an outcome reward; relative group normalization is a later operation.
- `rlvr1-recall-contrast-tests` — Submitted a, b, c, d. Only a earned credit. Field review: A binary all-tests checker awards one only if every expected output matches.
- `rlvr2-recall-explain` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Extraction and correctness comparison can fail for different reasons.
- `rlvr2-recall-contrast` — Submitted a, b, c, d. Only a earned credit. Field review: Numerically equivalent representations need not match as strings.
- `rlvr2-recall-contrast-order` — Submitted a, b, c, d. Only a earned credit. Field review: The last labeled answer reflects the stated final result and supersedes the initial attempt.
- `rlvr3-recall-explain` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Centering removes the prompt-level baseline and scaling expresses differences in SD units.
- `rlvr3-recall-contrast` — Submitted a, b, c, d. Only a earned credit. Field review: That standardized within-group reward is the group-relative advantage.
- `rlvr3-recall-formula` — Accepted (r-m)/s and ((r-m)/s)+0. Rejected (m-r)/s. Field review: Subtract the baseline before dividing by the positive standard deviation.
- `rlvr4-recall-explain` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The token probability ratio is current divided by old; the checker supplies an outcome-level reward.
- `rlvr4-recall-contrast` — Submitted a, b, c, d. Only a earned credit. Field review: The group mean is the centering baseline, distinct from the optional frozen reference.
- `rlvr4-recall-contrast-start` — Submitted a, b, c, d. Only a earned credit. Field review: A model that already follows the format and sometimes solves tasks can generate informative mixtures of successes and failures.
- `rlvr-explain-training` — Required r1, r2, r3. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The learned critic is unnecessary for the within-group comparison.
- `rlvr2-test-text-match` — Submitted a, b, c. Only c earned credit. Field review: 9 and 09 are different exact strings but both parse to base-ten integer 9. The normalizer already removes a trailing period.

Independent correction recheck of `rlvr3-binary-template.prompt`. The instantiated sentence reads “The number receiving reward 1 is $1$” for k=1. Across all 20 legal group counts the production grader accepted sqrt((G−k)/k) rounded to two decimal places and rejected offsets of ±0.001. That formula follows by dividing 1−k/G by sqrt((k/G)(1−k/G)) for the population of binary rewards.
