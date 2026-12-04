# lora grader review

[Recorded blind answers](lora-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `lab-post-training-adapter-count` — Blind 156. Checked 1 fixed case with adjacent submissions ±0.01 and 3 authored wrong-answer feedback submissions. Field review: 4*15+4*24=156.
- `lora-frozen-change-basics` — Submitted a, b, c, d. Only a earned credit. Field review: The base remains frozen; training changes the adapter factors that define the additive update.
- `lorp-frozen-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Matrix-vector multiplication distributes over matrix addition for every x.
- `lorp-what-trains` — Submitted a, b, c. Only a earned credit. Field review: Gradient descent directly updates A and B. Delta W is their product, not a separately trained dense array.
- `lorp-output-template` — Blind 7. Checked 20 legal parameter combinations with adjacent submissions ±0.01 and 40 authored wrong-answer feedback submissions. Field review: (1,3) dot (4,1)=7.
- `lorp-start-zero` — Submitted a, b, c. Only a earned credit. Field review: A zero update adds a zero contribution to the existing pretrained scores.
- `lorp-full-change-count` — Blind 60000. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: A full change has one independent number for each of 300*200 entries.
- `lorp-robot-freeze` — Submitted a, b, c. Only a earned credit. Field review: Detaching a separate legal adapter restores the stored original function; speed and relative accuracy are not assured.
- `lora-two-thin-matrices-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Multiplying d by r with r by k gives the needed d by k update with rank at most r.
- `lorp-table-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: For rank one each row is a scalar times A, so computing the common scalar Ax first is associative.
- `lorp-shapes` — Submitted a, b, c. Only a earned credit. Field review: The matching middle dimension is 2 and outer dimensions must reproduce 6 by 10.
- `lorp-entry-template` — Blind 10. Checked 3520 legal parameter combinations with adjacent submissions ±0.01 and 7040 authored wrong-answer feedback submissions. Field review: Multiply B_3=2 by A_2=5.
- `lorp-apply-template` — Blind -7. Checked 48 legal parameter combinations with adjacent submissions ±0.01 and 96 authored wrong-answer feedback submissions. Field review: Ax=1+2+4=7; B_2=-1 multiplies it.
- `lorp-rows-multiple` — Submitted a, b, c. Only a earned credit. Field review: Row i equals the scalar B_i times A. A column instead lies in the span of B.
- `lorp-rank-shape-robot` — Submitted a, b, c. Only a earned credit. Field review: A maps 256 to 4; B maps 4 to 512.
- `lora-count-savings-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Count dr entries of B and rk of A.
- `lorp-model-count-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: 32 layers times two adapted matrices per layer give 64 distinct factor pairs.
- `lorp-count-template` — Blind 4200. Checked 148 legal parameter combinations with adjacent submissions ±0.01 and 444 authored wrong-answer feedback submissions. Field review: 6*(600+100)=4200.
- `lorp-frozen-memory` — Submitted a, b, c. Only a earned credit. Field review: Frozen base weights still supply Wx on every forward pass, even though Adam stores no per-base-weight update state.
- `lorp-percent-template` — Blind 2.34. Checked 8 legal parameter combinations with adjacent submissions ±0.01 and 16 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/8 cases. Field review: 100*12*(1024+1024)/1024^2=2.34375.
- `lorp-small-matrix` — Submitted a, b, c. Only a earned credit. Field review: 2*(3+3)=12 exceeds nine full weights, so a low-rank parameterization does not automatically save storage.
- `lorp-why-low-rank` — Submitted a, b, c. Only a earned credit. Field review: Effective task changes may be approximated by a few outer products even when the original W has full rank.
- `lorp-raise-rank` — Submitted a, b, c. Only a earned credit. Field review: A higher rank expands the feasible update space; a controlled comparison can test whether rank is limiting performance.
- `lora-merge-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Adding BA once creates one d by k matrix, yielding the same linear function at scale one.
- `lorp-merge-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Distributivity predicts (W+BA)x=Wx+B(Ax); the two routes check identical output without adding the adapter twice.
- `lorp-why-b-zero` — Submitted a, b, c. Only a earned credit. Field review: Zero B makes BA zero even with random A, preserving the base function at initialization.
- `lorp-merged-entry-template` — Blind 7. Checked 56 legal parameter combinations with adjacent submissions ±0.01 and 112 authored wrong-answer feedback submissions. Field review: The added entry is B_2*A_1=1*3, plus W_21=4.
- `lorp-both-zero` — Submitted a, b, c. Only a earned credit. Field review: The gradient of B depends on Ax and the gradient of A depends on B, so with both zero neither updates under the stated gradient descent.
- `lorp-tasks-storage` — Blind 7.02. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: 7 billion plus five times .0042 billion is 7.021 billion before rounding.
- `lorp-unmerge` — Submitted a, b, c. Only a earned credit. Field review: At scale one W=W'-BA in exact arithmetic.
- `lora-explain` — Required r1, factors, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The factor shapes match the base matrix; the compact parameter count applies to trainable state, not all model storage.
- `lorp-recall-frozen-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The base still participates in the forward computation.
- `lorp-recall-frozen-contrast` — Submitted a, b, c. Only a earned credit. Field review: Apply W and deltaW to the same x and add the two results by linearity.
- `lorp-recall-frozen-formula` — Accepted W+deltaW and (W+ΔW). Rejected W-deltaW. Field review: The shared input factors out of Wx+deltaW*x.
- `lorp-recall-factors-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The bottleneck rank bounds deltaW rather than the frozen W.
- `lorp-recall-factors-contrast` — Submitted a, b, c. Only c earned credit. Field review: B(Ax) applies the two thin maps in sequence and avoids materializing BA.
- `lorp-recall-factors-formula` — Accepted BA and B*A. Rejected AB. Field review: The factor order puts the shared rank dimension inside the product.
- `lorp-recall-savings-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: This identifies which stored arrays scale with the smaller adapter.
- `lorp-recall-savings-contrast` — Submitted a, b, c. Only b earned credit. Field review: Gradients and Adam moments exist only for the trainable parameters, whereas base weights and batch tokens remain.
- `lorp-recall-savings-formula` — Accepted r*(d+k) and (r*(d+k))+0. Rejected r*d*k. Field review: Two factor matrices hold dr and rk entries respectively.
- `lorp-recall-merge-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The result can serve a fixed adapter without extra factor multiplications.
- `lorp-recall-merge-contrast` — Submitted a, b, c. Only a earned credit. Field review: Sharing a single frozen base allows a small task-specific adapter to be exchanged on demand.
- `lorp-recall-merge-formula` — Accepted A*x and Ax. Rejected Bx. Field review: The output component b_i(Ax) is linear in b_i with coefficient Ax.

Independent correction check. For b₂=−1,b₃=−4,a₂=2 the former entry constraints admit the right answer −8 and two wrong answers both equal to −2. The added constraint rejects this case; another case retained key 12 with distinct feedback at 7 and 6. For the merged entry w=2,b₂=4,a₁=2 gives both wrong routes 8; w=1 keeps the valid case with key 9 and distinct feedback for 7 and 8. Ran the actual grader with exact counts 156 and 4200, and ±0.01 offsets. Only the exact counts passed.
