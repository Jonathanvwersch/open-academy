# causal-masking grader review

[Recorded blind answers](causal-masking-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `lab-char-transformer-mask-leak` — Required normalization, correction, causality. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The last row has no future mass. The unit row-sum and prefix invariance require removing the blocked scores from the denominator.
- `dx-tf-4` — Submitted a, b, c, d. Only a earned credit. Field review: The prefix through position 3 includes its observed input token, whereas 4 is the target.
- `cm-hide-basics` — Submitted a, b, c, d. Only a earned credit. Field review: The allowed region includes the diagonal and every earlier source, with weights determined by scores.
- `cm-hide-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Predicting the next token from cat may use cat itself, but using the training target sat would leak the answer.
- `cm-hide-which` — Submitted a, b, c, d. Only a earned credit. Field review: Row 4 permits sources 1 through 4 inclusive.
- `cm-hide-diagonal` — Submitted a, b, c, d. Only a earned credit. Field review: A strictly lower triangular row 1 has no admissible source, leaving zero total exponential mass.
- `cm-hide-count-template` — Blind 45. Checked 10 legal parameter combinations with adjacent submissions ±0.01 and 20 authored wrong-answer feedback submissions. Field review: 1+...+9=9*10/2.
- `cm-hide-blocked-template` — Blind 36. Checked 10 legal parameter combinations with adjacent submissions ±0.01 and 20 authored wrong-answer feedback submissions. Field review: The nine by nine grid has 81 cells, 45 permitted and 36 strictly above the diagonal.
- `cm-hide-copy` — Submitted a, b, c, d. Only a earned credit. Field review: Unmasked teacher-forced inputs expose the target unavailable at generation time.
- `cm-hide-which-task` — Submitted a, b, c, d. Only a earned credit. Field review: The fourth token predicts the fifth while seeing only positions 1 to 4.
- `cm-zero-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Exponentiation gives exactly zero mass to minus infinity. Zero score instead contributes exp(0)=1.
- `cm-zero-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Masked future columns contribute zero to the denominator regardless of their original scores.
- `cm-zero-score-zero` — Blind 0.33. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: All three erroneous scores are zero so each has one third of the mass.
- `cm-zero-first` — Blind 1. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Only the position's own score survives and thus receives all normalized weight.
- `cm-zero-template` — Blind 0.27. Checked 24 legal parameter combinations with adjacent submissions ±0.01 and 48 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/24 cases. Field review: The self score is zero and the other allowed score is one, giving 1/(1+e).
- `cm-zero-last-row` — Submitted a, b, c, d. Only a earned credit. Field review: The final query has no future source, so its softmax is unchanged.
- `cm-zero-output` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Equal accessible scores give equal weights on values 2 and 4 for the first coordinate.
- `cm-zero-after-softmax` — Submitted a, b, c, d. Only a earned credit. Field review: The retained weights sum to .308, rather than one, because future scores entered the denominator.
- `cm-explain` — Required r1, r2, r3. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The layerwise argument is inductive: the union of prefixes ending at j<=t is still contained in t's prefix.
- `cm-recall-hide-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The diagonal remains available because the observed token is an input for predicting its successor.
- `cm-recall-hide-contrast` — Submitted a, b, c. Only b earned credit. Field review: The diagonal j=t is visible. The next token j=t+1 is blocked.
- `cm-recall-hide-formula` — Accepted T*(T+1)/2 and (T*(T+1)/2)+0. Rejected T*(T-1)/2. Field review: Row t contains t allowed sources.
- `cm-recall-scores-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Masking values or weights afterward would leave the original denominator.
- `cm-recall-scores-contrast` — Submitted a, b, c. Only c earned credit. Field review: Minus infinity eliminates the blocked exponential term. Zero scores retain positive mass and zeroing final weights alone fails to renormalize.
- `cm-recall-scores-formula` — Accepted -infinity and negative infinity. Rejected 0. Field review: Blocked scores must exponentiate to zero.
- `cm-code-block-predicate` — Submitted a, b, c. Only b earned credit. Field review: Block only strictly future source columns j>t; including equality would hide the observed token.
- `cm-code-score-overwrite` — Submitted a, b, c. Only a earned credit. Field review: Normalizing the allowed scores through t gives exactly the masked row once future zeros are appended.
- `cm-code-output-invariance` — Submitted a, b, c. Only a earned credit. Field review: Rows 1 and 2 cannot use source 3. Rows 3 and 4 can use it and can change.
