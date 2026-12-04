# mixture-of-experts grader review

[Recorded blind answers](mixture-of-experts-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `moe-route-basics` — Submitted a, b, c. Only a earned credit. Field review: The router scores all experts but sparse execution calls only the selected functions, with token-dependent assignment.
- `moe-route-why-half` — Submitted a, b, c. Only a earned credit. Field review: Equal selected probabilities divided by their common sum give half each. Top-2 generally gives unequal weights.
- `moe-route-weight` — Blind 0.57. Checked 4 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Unrounded calculation received credit on 2/4 cases. Field review: A and B have higher probabilities than either remaining .15; normalized A weight is 4/7.
- `moe-route-all` — Submitted a, b, c. Only a earned credit. Field review: With k equal to the expert count every expert runs, though the router still gives mixture weights.
- `moe-route-output` — Blind 7. Checked 7 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: .25*4+.75*8=7.
- `moe-count-basics` — Submitted a, b, c. Only a earned credit. Field review: Storage includes all experts and the router. Per-token execution includes router plus its selected experts.
- `moe-count-why-router` — Submitted a, b, c. Only a earned credit. Field review: All router scores are needed to compare experts before top-2 is known.
- `moe-count-total` — Blind 70. Checked 16 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: One expert has 4+2+4+2=12 parameters. Five experts plus a 5 by 2 router gives 70.
- `moe-count-active` — Blind 69. Checked 15 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: 21 router entries plus 48 selected expert entries.
- `moe-count-fixed` — Blind 86. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Residual width 4 fixes router width: 4*6+2*31=86.
- `moe-count-memory` — Submitted a, b, c. Only a earned credit. Field review: Decreasing k saves execution work but a later request may still select any stored expert.
- `moe-balance-basics` — Submitted a, b, c. Only a earned credit. Field review: Balancing discourages concentrated assignments while retaining sparse routing and the primary task loss.
- `moe-balance-why-raw` — Submitted a, b, c. Only a earned credit. Field review: P measures untruncated average router probabilities, distinct from hard assignment fractions f.
- `moe-balance-penalty` — Blind 1.6. Checked 4 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: All tokens choose expert 1, so 2*(1*.8+0*.2)=1.6.
- `moe-balance-near-uniform` — Submitted a, b, c. Only a earned credit. Field review: Argmax is always expert 1 despite the small margin.
- `moe-balance-tradeoff` — Submitted a, b, c. Only a earned credit. Field review: Better load balance reduces the busiest GPU's compute. More transfers can offset that benefit, so a latency ordering is unsupported.
- `moe-explain` — Required routing, counts, balance. Optional balancing-loss. Submitted all required rows, each single omission, and no rows. Field review: Sparse active count concerns a single token, whereas congestion is a batch-level distributional issue.
- `moe-recall-route-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Top-k changes the active set and normalization preserves their relative probabilities in the convention used here.
- `moe-recall-route-contrast` — Submitted a, b, c. Only a earned credit. Field review: Dividing each selected probability by their common sum preserves ratios and normalizes; uniform mixing would lose ratios.
- `moe-recall-route-formula` — Accepted p1/(p1+p2) and (p1/(p1+p2))+0. Rejected p1/p2. Field review: Only selected masses enter the rescaling denominator.
- `moe-recall-count-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The next token can select a different subset without changing storage.
- `moe-recall-count-contrast` — Submitted a, b, c. Only c earned credit. Field review: At fixed k and expert size, adding experts increases stored expert count while k experts still run. This distinction excludes router growth as specified.
- `moe-recall-count-formula` — Accepted n*d+k*C and (n*d+k*C)+0. Rejected n*d+n*C. Field review: Dense router has n*d coefficients and executing k experts uses k*C expert parameters.
- `moe-recall-balance-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Balancing is an auxiliary training signal and does not require each token to use all experts.
- `moe-recall-balance-contrast` — Submitted a, b, c. Only b earned credit. Field review: Pair the hard assignment fraction f with mean preselection probability P.
- `moe-recall-balance-formula` — Accepted 2*(f1*P1+(1-f1)*(1-P1)) and (2*(f1*P1+(1-f1)*(1-P1)))+0. Rejected f1*P1+(1-f1)*(1-P1). Field review: Two top-1 fractions sum to one, and the two average probability masses also sum to one; the convention multiplies their dot by two.
- `moe-route-excluded-weight` — Blind 0. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The selected probabilities are .4 and .3; excluded .2 gets no output weight.
- `moe-route-rescaled-output` — Blind 5.5. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: (.3*8+.5*4)/(.3+.5)=5.5.
- `moe-count-infer-top-k` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Subtract 5*2 router weights from 46 and divide by 12 per expert.
- `moe-balance-mixed-batch` — Blind 1.125. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: f1=.75 and P1=(.75*3+.25)/4=.625, so the scaled dot is 2*(.75*.625+.25*.375).
- `mixture-of-experts-review-inactive` — Submitted a, b, c. Only a earned credit. Field review: Serving arbitrary tokens without reloading requires storing all eight expert weight sets.
- `mixture-of-experts-review-capacity` — Submitted a, b, c. Only a earned credit. Field review: Training for balanced assignments routes work into underused capacity; choosing C more often worsens the bottleneck.
