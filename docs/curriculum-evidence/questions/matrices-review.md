# Answer-field review for matrices

The field paths below are relative to each exercise ID in `content/exercises/matrices.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](matrices-blind.md).

- `lab-pca-numpy-coordinates` · `accept, regex, solution` — 40×3 follows by summing over the matching 64. The accept list includes the independently written English answer; regex allows comma pairs, brackets and mathematical product notation with balanced dollar delimiters.
- `mat-rows-shapes-basics` · `options[a,b,c,d], solution` — a is the numerical matrix definition. b gives a coordinate vector, c the scalar from an inner product, d a summation rule. Shape in a is ordered rows then columns.
- `matp-rows-self-explain` · `options[a,b,c,d], solution` — a reduces three matched products per row. In lesson “Multiply a matrix by a vector” the two sums are 300+30−20=310 and 200+20−5=215. b falsely discards both age contributions, c keeps only two weights and d keeps columns rather than rows.
- `matp-vector` · `solution, options[a,b,c]` — a produces a 3×1 column. b mistakes input dimension 2 for output dimension; c reduces all rows into one value.
- `matp-vector-shape` · `options[a,b,c,d], solution` — a produces one scalar because there is one row. b retains the intermediates, c appends their sum, d incorrectly uses all pairings; the definition uses matching pairs.
- `matp-why-rows` · `options[a,b,c,d], solution` — a dots individual rows with the same vector. b describes copying columns rather than general computation; a basis-vector input can yield a column as a special case. c reduces across all rows, and d uses the input dimension as output count.
- `matp-vector-entry` · `solution, answer, tolerance` — 4×2−1=7 thousand with bedroom coefficient −1. Key and solution use exact integer arithmetic.
- `matp-vector-template` · `solution, tolerance, params, answer_expr` — The selected row is (7,1), yielding 21+3=24 under the selected weights. The key u*a+v*b matches the two matched products for all listed parameter values.
- `matp-recover-weight-template` · `params, answer_expr, tolerance, solution` — The first row is the first basis vector and hence gives w1=p. The second row implies w2=q−a*p. With a=3,p=2,q=23 the result is 17 and the forward check is (2,23).
- `mat-matrix-products-basics` · `options[a,b,c,d], solution` — b uses every left row and right column. a uses right rows, c describes a single vector dot and d is an intersection. The solution identifies each matrix entry.
- `matp-products-self-explain` · `options[a,b,c,d], solution` — a yields 12×100+3×50−20×5=1250. b uses a right row, c sorts by value rather than index and d uses bedroom counts across houses. The lesson's “Multiply two matrices” worked result confirms all positions.
- `matp-shape` · `solution, options[a,b,c]` — a keeps outer dimensions 2 and 4. b keeps the contracted inner dimension twice, c flips the output. There are eight individual row/column pairs.
- `matp-invalid` · `solution, options[a,b,c,d]` — a compares the required 3 and 2. b compares outer sizes, c compares column counts, d wrongly forbids equal row counts. Each specified feedback identifies the relevant inner size.
- `matp-entry-template` · `solution, tolerance, params, answer_expr` — Second row times first column gives 4×3−3×4=0. More generally this gives a*c+b*d for the four named coordinates.
- `matp-entry` · `solution, tolerance, answer` — (1,3,−1)·(1,0,4)=1+0−4=−3, the exact key.
- `matp-batch-shape` · `solution, options[a,b,c]` — a preserves all five observations and both target columns. b mistakenly retains feature count, c transposes output axes.
- `matp-recover-factor-entry` · `answer, tolerance, solution` — Solve 6+t=11, giving 5. Forward substitution returns 11.
- `matp-adjusted-prediction` · `answer, tolerance, solution` — Rent weights are column 2 after transpose. Dot with (2,3) gives 19, then add rent's adjustment of 1 to reach 20. The sale adjustment is irrelevant.
- `mat-explain-batch` · `rubric[rows,shapes,bias], exemplar, solution` — rows identifies one house and target per dot; shapes preserves dimensions (5,3),(3,2),(5,2); bias repeats the pair of adjustments at every row. The exemplar and solution implement the final worked example's matching-column addition generalized to five houses.
- `mat-check-shape` · `options[a,b,c,d], solution` — a results from contracting 512. b repeats 512, c transposes the 128×64 answer and d denies compatibility even though each inner length is 512.
- `dx-math-2` · `options[a,b,c,d], solution` — a gives ten class scores for each of 32 images. b repeats 784, c transposes images and classes and d ignores the matching inner 784.
- `mat-product-entry` · `answer, tolerance, common_wrong, hints, solution` — Hints identify row 2 and column 1. common_wrong[0] 5 changes −4 to +4; [1] 6 instead computes the first row's 2+0+4. The intended dot is −3.
- `mat-recall-rows-shapes-say` · `rubric[meaning,rule], exemplar` — meaning and rule follow from multiplying each row by the same vector, preserving result order. “Multiply a matrix by a vector” stacks outputs 310 and 215 in the same order as the house rows.
- `mat-recall-rows-shapes-contrast` · `options[a,b,c], solution` — a is prediction two. b is an entry of w and c comes from X[1,2]. Neither by itself combines the second house's features.
- `mat-recall-rows-shapes-formula` · `accept, regex, solution` — The independent “row i of A” is accepted. The pattern allows “the i-th row of matrix A”; substituting column i changes the computation. It misses conventional equivalent “A's ith row” (accept contains “A row i” but not this ordering).
- `mat-recall-matrix-products-say` · `rubric[meaning,rule], exemplar` — meaning and rule are the entry computation and compatibility condition. The lesson's second worked example uses a three-coordinate left row and three-coordinate right column for each entry.
- `mat-recall-matrix-products-contrast` · `options[a,b,c], solution` — c selects house by row and output by column. a swaps prediction with observation index, b refers to an entry in the input. The feedback correctly locates both distractors.
- `mat-recall-matrix-products-formula` · `accept, regex, solution` — m×p is the shape, with n contracted. The list and regex cover the requested output and common tuple styles and exclude p×m.

## Independent recheck after revision

Production `gradeExercise` accepted “A’s ith row”, “A's i-th row” and “row i of A” for `mat-recall-rows-shapes-formula`. It rejected “A's ith column” and “row j of A”. The revised pattern preserves both the axis and index.
