# inverses-linear-systems grader review

[Recorded blind answers](inverses-linear-systems-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `inv-identity-inverse-basics` — Submitted a, b, c. Only a earned credit. Field review: The identity sends x to x. Applying the inverse to Ax recovers the input x.
- `inv-ii-self-explain` — Submitted a, b, c. Only c earned credit. Field review: Their product should give I, the matrix that leaves every possible input unchanged.
- `inv-ii-identity-product` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Right multiplication by I retains A, including row 2 column 1.
- `inv-ii-pick-inverse` — Submitted a, b, c, d. Only c earned credit. Field review: Determinant 3*1-1*1=2, so the adjugate rows (1,-1),(-1,3) must be divided by 2.
- `inv-ii-entry-template` — Blind -5. Checked 9 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: det=3*2-5=1 and the adjugate lower-left entry is -5.
- `inv-ii-missing-entry` — Blind 2. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The determinant is 1 and the bottom-right adjugate entry equals original upper-left 2.
- `inv-ii-product-order` — Submitted a, b, c. Only a earned credit. Field review: Undo A first and then B, requiring B inverse times A inverse acting on the left.
- `inv-ii-colour-filter` — Blind 7. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Subtract r+g=10 from 2r+g=17.
- `inv-elimination-basics` — Submitted a, b, c. Only c earned credit. Field review: Subtracting a multiple of one entire equation preserves common solutions and cancels a chosen coefficient.
- `inv-el-self-explain` — Submitted a, b, c. Only b earned credit. Field review: The identical x2 coefficients cancel and the x3 coefficient becomes 4.
- `inv-el-write-matrix` — Submitted a, b, c. Only a earned credit. Field review: Read coefficients across each equation and preserve equation order in b.
- `inv-el-two-template` — Blind 5. Checked 9 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Subtract the second equation from the first: x1=12-7.
- `inv-el-inverse-route` — Blind -3. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The inverse's second row gives -7+4.
- `inv-el-no-solution` — Submitted a, b, c. Only c earned credit. Field review: Zero equals -3 is inconsistent, so no vector can satisfy both original equations.
- `inv-el-three-unknowns` — Blind 5. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Subtract consecutive equations to get x2+2x3=13 and x2+3x3=18; their difference gives 5.
- `inv-el-augmented-three` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: First two rows give x1=2. Then y+z=7 and 3y+5z=29 give z=4, y=3. 4 is x3. 7 is the joint total x2+x3. Substituting x3=4 leaves x2=3.
- `inv-el-swap-needed` — Submitted swap-whole-rows, swap-left-block, replace-zero. Only swap-whole-rows earned credit. Field review: The row with a second pivot 3 must carry its RHS 10 across the swap.
- `inv-el-fertiliser` — Blind 6. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Subtract P+Q=10 from 2P+Q=16 to give P=6.
- `inv-transpose-basics` — Submitted a, b, c. Only b earned credit. Field review: Transpose swaps the row and column indices.
- `inv-tr-self-explain` — Submitted a, b, c. Only a earned credit. Field review: The product transpose rule reverses order so its product dimensions and entries match.
- `inv-tr-entry-template` — Blind 6. Checked 9 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Transposed entry 12 equals original entry 21.
- `inv-tr-dot-template` — Blind 17. Checked 9 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: 3*3+2*4=17.
- `inv-tr-product-shapes` — Submitted a, b, c. Only c earned credit. Field review: AB has shape 2 by 4 so its transpose has shape 4 by 2.
- `inv-tr-pick-symmetric` — Submitted a, b, c. Only b earned credit. Field review: Matching off-diagonals -3 make the matrix equal to its transpose.
- `inv-tr-gram-template` — Blind 16. Checked 7 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The off-diagonal Gram entry is column one dot column two: 4*1+2*6.
- `inv-tr-ratings` — Submitted a, b, c. Only a earned credit. Field review: Dot products are symmetric under exchanging the two film columns; individual ratings need not coincide.
- `inv-explain-solve` — Required inverse, elimination, check. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Invertibility ensures a unique solution and full pivots in a square system.
- `inv-recall-identity-inverse-say` — Required meaning, rule. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Both products equal the identity for an invertible square matrix.
- `inv-recall-identity-inverse-contrast` — Submitted a, b, c. Only a earned credit. Field review: Reversing factors permits adjacent inverse pairs to cancel.
- `inv-recall-identity-inverse-formula` — Accepted a*d-b*c and det(A). Rejected ad+bc. Field review: The scalar determinant normalizes the adjugate.
- `inv-recall-elimination-say` — Required meaning, rule. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Treating the bar as a barrier would change the constraints.
- `inv-recall-elimination-contrast` — Submitted a, b, c. Only b earned credit. Field review: The false equation proves inconsistency.
- `inv-recall-elimination-contrast2` — Submitted a, b, c. Only a earned credit. Field review: Subtracting complete equalities is an invertible row operation; swapping only RHS entries need not preserve anything.
- `inv-recall-transpose-say` — Required meaning, rule. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Its diagonal need not be constant or positive.
- `inv-recall-transpose-contrast` — Submitted a, b, c. Only c earned credit. Field review: Reflection across the main diagonal preserves each pair of entries.
- `inv-recall-transpose-formula` — Accepted B^T A^T and Bᵀ Aᵀ. Rejected A^T B^T. Field review: Transposing AB swaps the factors as well as their indices.
