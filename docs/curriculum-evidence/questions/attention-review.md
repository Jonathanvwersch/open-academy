# attention grader review

[Recorded blind answers](attention-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `attn-score-basics` — Submitted a, b, c, d. Only a earned credit. Field review: The score uses the query and source key. Frequency, prior output and the weighted value are absent.
- `attn-score-reason` — Submitted a, b, c, d. Only c earned credit. Field review: For width four the divisor is sqrt(4)=2 regardless of number of sources or query component values. Normalization comes later.
- `attn-score-faded` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Dot 6 divided by sqrt(4) yields 3.
- `attn-score-template` — Blind 2. Checked 84 legal parameter combinations with adjacent submissions ±0.01 and 168 authored wrong-answer feedback submissions. Field review: Dot 2*1+1*2 gives 4 before division by 2.
- `attn-score-cosine` — Submitted a, b, c, d. Only b earned credit. Field review: Linearity doubles every dot product including negative ones. Width, divisor and score signs are unchanged.
- `attn-score-transfer` — Blind 2. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Scaled dots are (2-2)/2=0 and -4/2=-2. The first exceeds the second by 2.
- `attn-weight-basics` — Submitted a, b, c, d. Only c earned credit. Field review: A row softmax takes all source scores for the same query together. Direct division can give negative weights, and argmax discards positive shares.
- `attn-weight-reason` — Submitted a, b, c, d. Only a earned credit. Field review: Its unnormalized mass is exp(0)=1. The scaled score includes no offset, and there is no guaranteed minimum self-weight.
- `attn-weight-faded` — Blind 0.58. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: The first mass e competes against two unit masses and e/(e+2) rounds to .58.
- `attn-weight-template` — Blind 0.68. Checked 20 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/20 cases. Field review: The first mass exp(.75) divided by exp(.75)+1 gives .67918.
- `attn-weight-confusion` — Submitted a, b, c, d. Only d earned credit. Field review: Equal finite scores give two equal strictly positive normalized weights.
- `attn-weight-transfer` — Submitted a, b, c, d. Only b earned credit. Field review: First-source weights are e/(e+1) and 1/(1+e^2). The second value is the smaller probability because it addresses the first snippet.
- `attn-mix-basics` — Submitted a, b, c, d. Only d earned credit. Field review: The output is a weighted sum of values. Keys only set scores, and softmax keeps both values for finite unmasked scores.
- `attn-mix-reason` — Submitted a, b, c, d. Only b earned credit. Field review: The cat contributes its positive mass times 2. A larger mass on the other source cannot eliminate it.
- `attn-mix-faded` — Blind 6. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The second component is .25*0+.75*8.
- `attn-mix-template` — Blind 0.5. Checked 27 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The first component is .5*2+.5*(-1).
- `attn-mix-keys` — Submitted a, b, c, d. Only a earned credit. Field review: Weights depend on QK, whereas the output uses V. Changing V can therefore change the weighted sum.
- `attn-mix-full` — Blind 3.52. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The scaled scores are 2 and 0. The first component is 4*exp(2)/(exp(2)+1)=3.5232.
- `attn-mix-transfer` — Blind 5. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The second entries contribute 0, 3 and 2.
- `attn-explain` — Required scores, weights, values. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The construction needs separate score, normalization and value-mixing steps. The positivity argument explains contribution from a lower-scored source.
- `dx-tf-3` — Blind 8.04. Checked 1 fixed case with adjacent submissions ±0.01 and 3 authored wrong-answer feedback submissions. Field review: Scaled scores sqrt(2) and 0 give first component 10/(1+exp(-sqrt(2)))=8.0443.
- `attn-recall-score-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: It is one unnormalized score per query/source pair before softmax.
- `attn-recall-score-contrast` — Submitted a, b, c. Only a earned credit. Field review: The doubled query leaves cosine invariant and softmax weights generally change nonlinearly. Dot-product scaling stays linear.
- `attn-recall-score-formula` — Accepted (a*c+b*d)/sqrt(2) and ((a*c+b*d)/sqrt(2))+0. Rejected (a*c+b*d)/2. Field review: The two paired products form the dot; both vectors have width 2.
- `attn-recall-weights-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The normalization is row-wise and establishes positive weights summing to one for finite scores.
- `attn-recall-weights-contrast` — Submitted a, b, c. Only b earned credit. Field review: Unrestricted value entries and dot scores can be negative, whereas exponentiation and row normalization impose the probability constraints.
- `attn-recall-weights-formula` — Accepted exp(x)/(exp(x)+exp(y)) and (exp(x)/(exp(x)+exp(y)))+0. Rejected x/(x+y). Field review: The first source's mass belongs in the numerator, and both masses compete in the denominator.
- `attn-recall-mix-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The output shares value width, which is independent of query width.
- `attn-recall-mix-contrast` — Submitted a, b, c. Only a earned credit. Field review: The score dots query and key componentwise. Values can have a different common width.
- `attn-recall-mix-formula` — Accepted w*x+(1-w)*y and (w*x+(1-w)*y)+0. Rejected w*y+(1-w)*x. Field review: Weights belong to their respective values, so swapping their coefficients changes the result.
- `attn-recover-weight` — Blind 0.75. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Solve 2*(1-p)+10*p=8 to get p=6/8.
- `attn-code-scale-width` — Submitted a, b, c. Only b earned credit. Field review: Divide by sqrt(9), the key width, regardless of the 6 tokens or value width 4.
- `attn-code-query-pair` — Submitted a, b, c. Only b earned credit. Field review: The row selects query t and the column selects key j. Indexing both with t ignores source changes.
- `attn-code-softmax-axis` — Submitted a, b, c. Only c earned credit. Field review: The second row for pine is (2,-2,1). Column selection groups different queries and the whole table also mixes query distributions.
- `attn-code-value-array` — Submitted a, b, c. Only b earned credit. Field review: The destination row is 2 and the array being mixed holds values, yielding a21*v11+a22*v21.
- `attn-code-output-width` — Submitted a, b, c. Only c earned credit. Field review: Scalar times vector and vector addition preserve the width of the input values, independently of source count and query width.
