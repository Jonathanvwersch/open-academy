# multi-head-attention grader review

[Recorded blind answers](multi-head-attention-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `lab-char-transformer-head-order` — Required values, order. Optional correction. Submitted all required rows, each single omission, and no rows. Field review: The two explicit traces distinguish semantic layout from shape or element count.
- `mha-heads-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Parallel learned Q,K,V projections can use every embedding and every eligible source. Neither token partitioning nor sequential execution describes this.
- `mhap-heads-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: The same token inputs produce different queries and keys under distinct projections. Both heads use the same width and row softmax.
- `mhap-head-width-template` — Blind 16. Checked 28 legal parameter combinations with adjacent submissions ±0.01 and 56 authored wrong-answer feedback submissions. Field review: 96/6=16.
- `mhap-query-entry` — Blind -2. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: The second column gives 2*0+1*1+3*(-1)+0*1=-2.
- `mhap-head-score-template` — Blind 4.5. Checked 16 legal parameter combinations with adjacent submissions ±0.01 and 32 authored wrong-answer feedback submissions. Field review: Dot 3*2+1*1+0*5+2*1=9, divide by sqrt(4).
- `mhap-whole-embedding` — Submitted a, b, c, d. Only a earned credit. Field review: An 8 by 4 projection reads all 8 inputs and returns 4 outputs.
- `mhap-two-key-output` — Blind 8.81. Checked 1 fixed case with adjacent submissions ±0.01 and 3 authored wrong-answer feedback submissions. Field review: The first entry is 10 times sigmoid(4/sqrt(4))=8.80797.
- `mhap-robot-heads` — Submitted a, b, c, d. Only a earned credit. Field review: The receptive window is identical but independent weights can emphasize different source positions, with each row still summing to one.
- `mha-combine-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Concatenation preserves all head coordinates and the output projection learns their combinations.
- `mhap-combine-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: The first projection column selects coordinates 1 and 3, 0.33 plus 2.18. Simply concatenating cannot perform the addition.
- `mhap-concat-width-template` — Blind 128. Checked 88 legal parameter combinations with adjacent submissions ±0.01 and 176 authored wrong-answer feedback submissions. Field review: 8 heads times 16 coordinates yields 128 columns.
- `mhap-output-entry-template` — Blind 4. Checked 810 legal parameter combinations with adjacent submissions ±0.01 and 1620 authored wrong-answer feedback submissions. Field review: The first output is 3+2*3-5=4.
- `mhap-average-heads` — Submitted a, b, c, d. Only a earned credit. Field review: An average maps two 4-vectors to one 4-vector and loses separate coordinates. The existing matrix expects width 8.
- `mhap-output-matrix-size` — Blind 262144. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: A dense 512 by 512 matrix contains 262144 entries.
- `mhap-joint-readings` — Submitted a, b, c, d. Only a earned credit. Field review: Four width-eight outputs concatenate to 32 and a square projection keeps that width for every token.
- `mha-shapes-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Each query token has one weight for each source token, independent of projection width.
- `mhap-shapes-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Separate the feature columns by head while keeping all three tokens in each head. Reshaping does not normalize.
- `mhap-weight-count-template` — Blind 54. Checked 50 legal parameter combinations with adjacent submissions ±0.01 and 100 authored wrong-answer feedback submissions. Field review: 6*3*3=54.
- `mhap-param-count-template` — Blind 409600. Checked 27 legal parameter combinations with adjacent submissions ±0.01 and 81 authored wrong-answer feedback submissions. Field review: Queries, keys, values and output each account for 320 squared parameters.
- `mhap-head-columns` — Submitted a, b, c, d. Only a earned credit. Field review: Blocks have width 12/3=4 and the second one starts after columns 1–4.
- `mhap-more-heads` — Submitted a, b, c, d. Only a earned credit. Field review: Doubling head count at fixed total width halves head width and doubles the number of square attention tables.
- `mhap-long-sentence-shapes` — Submitted a, b, c, d. Only a earned credit. Field review: The axes count heads, queries and keys, hence (12,10,10), regardless of width 768.
- `mha-explain-layer` — Required r1, r2, output-mix. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The full projection and concatenation preserve the fixed model width while permitting distinct source distributions and linear combinations.
- `mha-recall-heads-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Distinct learned projections explain specialization without restricting each input to a feature slice.
- `mha-recall-heads-contrast` — Submitted a, b, c. Only a earned credit. Field review: Each head projects all d coordinates into d_k outputs.
- `mha-recall-heads-formula` — Accepted d/h and (d/h)+0. Rejected h/d. Field review: Divide the total equal-width query dimension among h heads.
- `mha-recall-combine-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Concatenation preserves coordinates and the learned projection supplies the mixing.
- `mha-recall-combine-contrast` — Submitted a, b, c. Only b earned credit. Field review: Only concatenation makes h times d_k entries. Elementwise sum or averaging would leave d_k.
- `mha-recall-combine-formula` — Accepted W_O and output matrix. Rejected W_Q. Field review: The learned model-width output projection follows concatenation.
- `mha-recall-shapes-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Rows are distributions over source positions, with neither axis a feature dimension.
- `mha-recall-shapes-contrast` — Submitted a, b, c. Only c earned credit. Field review: h*T*T grows with heads while each width d/h shrinks and the four projections remain d squared each.
- `mha-recall-shapes-formula` — Accepted 4*d^2 and (4*d^2)+0. Rejected 4*d*h. Field review: Three d by d projection matrices plus one d by d output matrix supply four times d squared.

Independent correction check. Instantiating mhap-output-entry-template with (a,b,m,n)=(0,1,0,1) now fails the constraint because the two explicit diagnostic formulas coincide. With (0,2,0,1), the dot product is −1 and the grader distinguishes incorrect 3 from incorrect 1.
