# Answer-field review for vectors

The field paths below are relative to each exercise ID in `content/exercises/vectors.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](vectors-blind.md).

- `vec-points-moves-basics` · `options[a,b,c,d], solution` — a describes a real coordinate vector. b ignores coordinate roles, c describes a scalar norm, d excludes mixed features. c.feedback says “several numbers” although a one-component vector is valid. solution should qualify swapping as swapping unequal entries; (2,2) is unchanged.
- `vecp-add-self-explain` · `options[a,b,c,d], solution` — a combines like axes. b assumes placement on page, c mixes axes, d incorrectly excludes vertical addition. The worked values give x=3 and y=4. c.feedback contains “an horizontal” and “a up”.
- `vecp-add-template` · `tolerance, solution, params, answer_expr` — For all supplied integers, vertical total is b+d; the horizontal values a,c are irrelevant. The blind draw gives −5+5=0.
- `vecp-feature` · `solution, options[a,b,c]` — a groups three attributes of one sample. b mistakes inputs for predictions. c treats attributes as separate observations. The solution decodes area 120, bedrooms 3, age 15.
- `vecp-entry` · `tolerance, solution, answer` — Indexing starts at 1 under the stated convention. The second value is 3 bedrooms, matching the exact key.
- `vecp-add` · `solution, options[a,b,c]` — a=(4,1). b wrongly adds the magnitude of −1. c multiplies coordinate pairs to get (3,−2).
- `vecp-new-moves` · `solution, options[a,b,c]` — a=(1,2). b changes −1 to +1, c changes +5 to −5. Each feedback uses the appropriate incorrectly signed coordinate.
- `vecp-order` · `solution, options[a,b,c,d]` — a keeps a common coordinate frame. b treats vectors as sets, c confuses adding scalars with ordering coordinates, d relabels the point without relabeling the axes.
- `vecp-missing-move` · `tolerance, solution, answer` — Final minus intermediate position is (5,2)−(2,−1)=(3,3). The exact key and solution request only the vertical entry.
- `vec-change-move-basics` · `options[a,b,c,d], solution` — a applies one scalar uniformly. b adds, c scales one coordinate and d takes a norm. b/c correctly qualify their direction claims with “usually”. Zero scaling yields a point at the origin.
- `vecp-scale-self-explain` · `options[a,b,c,d], solution` — a is the identity (2,1)+(−1,2)=(1,3). b confuses difference with a, c uses −b and d reverses origin and destination. Numerical feedback agrees in all three cases.
- `vecp-scale-template` · `tolerance, solution, params, answer_expr` — First component is c*a; b is irrelevant. At seed 1, c=0 returns the scalar already shown, a trivial legal draw. Other trivial draws include c=1 and a=0.
- `vecp-half` · `solution, options[a,b,c]` — a=(3,1). b halves only the first dimension; c reverses direction. The solution's positive half-scale keeps the arrow's direction.
- `vecp-zero` · `solution, options[a,b,c,d]` — a gives (0,0), a vector of norm zero. b gives a scalar, c zeroes only one coordinate and d confuses multiplication by 0 with addition of 0.
- `vecp-why-scale-all` · `solution, options[a,b,c,d]` — a scales both coordinates by 2. b and d double just one component. c adds one to both. Only a has both original slope 2 and double norm.
- `vecp-negative` · `solution, options[a,b,c,d]` — a cancels both components of (2,−3). b and c reverse only one sign. d swaps components rather than negating.
- `vecp-subtract` · `tolerance, solution, answer` — 3a=(3,6), so subtracting b gives (0,7) and the requested exact vertical answer is 7.
- `vecp-find-scalar` · `tolerance, solution, answer` — −6/2=−3/1=−3. Its absolute value measures the length factor, and its negative sign reverses the move.
- `vec-length-distance-basics` · `options[a,b,c,d], solution` — a matches Pythagoras. b vanishes on (3,−3); c is 7 for (3,4); d is 4. Neither c nor d equals the straight-line 5.
- `vecp-distance-self-explain` · `options[a,b,c,d], solution` — a uses the joining move (3,4), length 5. b's positivity claim fails for negative differences. c's √41 measures the offset of q=(4,5) from zero and d denies translation invariance.
- `vecp-norm-meaning` · `options[a,b,c,d], solution` — a is straight-line length, b may cancel, c is dimension and d is direction. Reversing all coordinates preserves the sum of their squares.
- `vecp-norm` · `solution, options[a,b,c]` — a computes 5. b measures a two-leg route of 7; c stops at 25 squared pixels. Each feedback identifies the corresponding lost operation.
- `vecp-norm-template` · `tolerance, solution, params, answer_expr` — The legal grid k=1…6 gives horizontal 3k and vertical −4k. The sum of squares is 25k², whose root is 5k since k>0; seed 1 gives 20.
- `vecp-why-root` · `solution, options[a,b,c]` — a restores distance units from squared units. b confuses sign removal with the square root; c confuses Euclidean and grid distance. For these nonzero components the squares are positive.
- `vecp-distance` · `tolerance, solution, answer` — q−p=(3,4), yielding exact integer 5. The endpoints themselves have different norms; the solution uses their difference.
- `vecp-units` · `solution, options[a,b,c]` — The 4 km gap contributes 16; 4000 m contributes 16,000,000 in the raw metric. a matches; b conflates physical invariance with numerical distance and c reverses growth. Room-count contribution stays 4.
- `vecp-zero-length` · `tolerance, solution, answer` — (2,−1,−2) has squared length 4+1+4=9. The exact key is the root, 3.
- `vec-check-combo` · `accept, regex, hints, solution` — Hints[0,1] correctly obtain (3,6) then subtract matched coordinates. Accept and regex include the required pair (0,7); (+0.0,+7.0) is equivalent. Reversing signs in b gives a different y and should fail.
- `dx-math-1` · `answer, tolerance, common_wrong, solution` — Squares 9+16+144=169, root 13. common_wrong[0,1] are the axiswise total 19 and squared norm 169, respectively.
- `vec-norm-1` · `answer, tolerance, common_wrong, hints, solution` — Squares 1+4+4=9 give norm 3. common_wrong[0..2] are signed sum 1, L1 norm 5 and squared length 9. Both hints progress to the root.
- `vec-distance` · `answer, tolerance, common_wrong, hints, solution` — (−3,4) or its reverse gives 5. common_wrong[0,1] give L1 distance 7 or squared L2 distance 25. The hint applies the norm to a difference.
- `vec-scale-dominance` · `options[a,b,c,d], hints, solution` — a follows from 2500 versus 4. b confuses uniform squaring with equal scores, c credits integer status, d confuses physical unit interpretation with a raw numeric calculation. The hint directs attention to gaps and squares.
- `vec-review-l1-l2` · `options[a,b,c,d], solution` — a is √Σxᵢ². b gives L1, c gives L∞, d can cancel. Taking x=(3,−4) distinguishes 5 from 7, 4 and −1.
- `vec-explain` · `rubric[r1,r2,r3], exemplar, solution` — r1 decodes the three fixed features, r2 explains the raw squared gaps, and optional r3 suggests division by a reference size. “Measure length and distance” shows 50² and 2², then explicitly rescales by 100 and 2. That confirms exemplar arithmetic. Scaling reduces systematic unit effects but cannot guarantee against dominance on an individual comparison.
- `vec-recall-points-moves-say` · `rubric[components,addition], exemplar` — components and addition match both parts of the stem. The first lesson step adds horizontal and vertical displacements separately; the exemplar states the general rule.
- `vec-recall-points-moves-contrast` · `options[a,b,c], solution` — b is the sum of vertical offsets. a would use subtraction and c would use the first coordinate. c.feedback has an initial lowercase “horizontal”.
- `vec-recall-points-moves-formula` · `accept, regex, solution` — Independent formula agrees. The accept list and regex cover TeX, compact and Unicode subscripts. The regex allows both orders independently in the commutative sums, but independently optional parentheses allow an unmatched opening or closing parenthesis.
- `vec-recall-change-move-say` · `rubric[components,direction], exemplar` — components and direction specify two requested properties and the second lesson step explicitly derives them. For a nonzero vector x and c<0, cx points in direction −x/‖x‖.
- `vec-recall-change-move-contrast` · `options[a,b,c], solution` — c takes b to a; applying a's option a+b from b gives a+2b and b's option −b takes it to the origin. The keyed formula holds for arbitrary a and b.
- `vec-recall-change-move-formula` · `accept, regex, solution` — The expression matches the independently typed c*x at both indices. The regex also permits reversed multiplication order and LaTeX subscripts. Independently optional delimiters admit malformed unmatched parentheses.
- `vec-recall-length-distance-say` · `rubric[norm,distance], exemplar` — norm gives √Σxᵢ²; distance applies that to q−p. “Measure length and distance” demonstrates both with (3,4), whose root-sum-of-squares is 5.
- `vec-recall-length-distance-contrast` · `options[a,b,c], solution` — b is the Euclidean separation; a is q's distance from origin and c is a vector. b holds for arbitrary p,q including p=q.
- `vec-recall-length-distance-formula` · `answer, variables, solution` — sqrt(x_1^2+x_2^2) matches at (3,−4)→5 and (0,0)→0. The solution includes both the squares and square root.

## Independent recheck after edits

- `vec-points-moves-basics.options[c].feedback` now correctly distinguishes opposite one-dimensional displacements with equal lengths. Its solution qualifies swapping entries as swapping unequal values.
- `vecp-add-self-explain.options[c].feedback` now describes one horizontal and one vertical offset with correct articles. Their sum 4 is an incorrect horizontal total; the actual total is 3.
- Production `gradeExercise` accepted the parenthesized and bare forms of `a_1+b_1,a_2+b_2` and `c*x_1,c*x_2` for the two recall pair prompts. Removing just the left or just the right parenthesis from either parenthesized pair earned zero credit.
