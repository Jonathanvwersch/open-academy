# Answer-field review for dot-product

The field paths below are relative to each exercise ID in `content/exercises/dot-product.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](dot-product-blind.md).

- `dot-weighted-total-basics` · `options[a,b,c,d], solution` — c performs the weighted sum. a normalizes first, b adds the vectors and d keeps separate products. The latter two return vectors while c returns a scalar.
- `dot-arrow-alignment-basics` · `options[a,b,c,d], solution` — c follows from positive lengths times cosθ. a compares lengths, b asserts a far/close rule and d wrongly tests each coordinate sign. b.feedback's observation that distance is nonnegative does not refute the proposed qualitative correlation. A direct counterexample is (1,0) and (1,0), distance zero and positive dot.
- `dot-direction-only-basics` · `options[a,b,c,d], solution` — d compares directions. a measures one vector, b is the unnormalized dot and c describes the opposite dependence. The nonzero premise makes division legitimate.
- `dotp-total` · `solution, options[a,b,c]` — 4−10+18=12 gives a. b flips the second sign for 32. c sums all six unsigned entries, 1+2+3+4+5+6=21. The explanations reproduce each choice.
- `dotp-total-template` · `solution, tolerance, params, answer_expr` — The answer u*a+v*b sums two compatible price contributions. At seed 1, (3)(5)+(−3)(5)=0. A cancellation here is compatible with a simplified model with signed weights.
- `dotp-model` · `solution, options[a,b,c]` — a isolates the 2-thousand-per-bedroom coefficient. b changes the area feature instead. c treats marginal weight as a multiplier on the total.
- `dotp-quiz-backwards` · `solution, tolerance, answer` — 5×3+3×0−w=13, so w=2. Forward check 15−2=13.
- `dotp-order` · `solution, options[a,b,c,d]` — Reordering by meaning yields a=0.5×4+2×1=4. b uses storage order for 8.5, c adds to 7.5, d multiplies the two weights to 1. The model's data layout matters.
- `dotp-negative-weight` · `solution, options[a,b,c]` — a decreases by one thousand per year. b drops the negative sign, c implies age coefficient zero. Area is fixed.
- `dotp-why-total` · `solution, options[a,b,c,d]` — a converts counts to points per category before addition, yielding 18+0−2=16. b invokes integrality, c invokes question count, d ignores different weights.
- `dotp-why-shadow` · `solution, options[a,b,c]` — a: (3,4)=b/2; (4,−3)·(6,8)=0 and (3,4) points positively along b. b mistakes the arrow's √50 length for its projection; c uses a length of 5 instead of 10 for b.
- `dotp-sign` · `solution, options[a,b,c]` — a is the x-coordinate of a, which is negative. b ignores sign of projection; c confuses “different” with perpendicular. The phrase “negative horizontal component value” in the blind note denotes x<0.
- `dotp-alignment-template` · `solution, tolerance, params, answer_expr` — The expression h*k is correct since the second coordinate of b is always zero. This seed gives 3, equal to the displayed k because h=1. h=0 or k=1 also give trivial instances.
- `dotp-right-angle` · `solution, options[a,b,c]` — a: a nonzero length product times cosθ is zero only at 90°. Exactly opposite arrows (b) give a negative result, and c is unnecessary, as (2,0)·(0,1)=0.
- `dotp-projection` · `solution, tolerance, answer` — The signed projection is already measured along the unit direction. Multiply by the reference length 2 to recover the exact dot 6.
- `dotp-reverse` · `solution, options[a,b,c]` — a gives −6 by linearity. b holds norms fixed but changes angle, c confuses a 180° reversal with a 90° rotation. Zero individual products stay zero under negation; a's “every product changes sign” is strictly true only for nonzero products.
- `dotp-corridor` · `solution, tolerance, answer` — Dot 50 divided by √(9+16)=5 gives 10, which is no larger than ‖a‖=√125. This is the scalar component rather than its vector form.
- `dotp-why-not-lengths` · `solution, options[a,b,c,d]` — a fits both arrow direction and −4. b drops the sign, c considers only the zero vertical term and d equates equal lengths with equal direction.
- `dotp-cosine` · `solution, tolerance, answer` — The two lengths are both 5 and the dot is 24; their ratio 24/25=0.96 is exact.
- `dotp-cosine-template` · `solution, tolerance, params, answer_expr` — For each legal k, the ratio is (3k+12)/(5√(k²+9)), with a positive denominator. At k=4 it equals 0.960. The key rounds to the requested thousandth before exact grading.
- `dotp-dot-from-cos` · `solution, tolerance, answer` — Rearrange d/(2×3)=0.5 to get 3, consistent with the exact key.
- `dotp-scaling` · `solution, options[a,b,c,d]` — a describes numerator and denominator doubling. b misses the dot change 24→48; c ignores a despite its changed norm 5→10; d incorrectly limits scale invariance to high scores.
- `dotp-zero` · `solution, options[a,b,c]` — a: both numerator and denominator are zero. b treats undefined 0/0 as zero and c posits all directions for the zero vector. The mathematical solution is undefined.
- `dotp-attention` · `solution, options[a,b,c]` — a follows from bilinearity in one argument: 3×2=6. b would describe normalized direction agreement; c introduces a second factor of three without scaling both arguments.
- `dotp-position` · `solution, options[a,b,c]` — a follows from the given 10-fold scaling. b incorrectly equates counts, c would require the endpoints themselves to coincide. Their distance is √162.
- `dot-check-1` · `answer, tolerance, hints, solution` — The hint lists the three matched products; 4−10+18=12 is their sum.
- `dot-faded-cos` · `answer, tolerance, common_wrong, hints, solution` — The two hints give 24 and the divisor 25; 0.96 is the exact requested two-place result. common_wrong[0] scores 24, the unnormalized dot.
- `dot-cos-core` · `answer, tolerance, common_wrong, hints, solution` — Hints recover dot 1 and norms √2 each. common_wrong[0] stops at dot=1; 1/2 is correct. cos 60°=1/2 confirms the final angle.
- `dot-review-zero` · `options[a,b,c,d], solution` — a follows from nonzero lengths and cosθ=0; b contradicted by coordinate basis vectors, c gives a negative dot and d gives square length >0. All false feedback examples agree.
- `dot-review-weighted` · `answer, tolerance, solution` — 2×3−1×4+0.5×2=3 thousand. Both feature order and dimensions agree.
- `dot-transfer-attention` · `options[a,b,c,d], hints, solution` — a triples the positive score at fixed angle. b normalizes away length, c scales both, d reverses sign. The hint singles out scaling one factor and the solution explains the resulting bias.
- `dot-explain` · `rubric[r1,r2,r3], exemplar` — r1 covers fixed-length maximum at cosθ=1, zero at 90° and negative beyond; r2 limits an increase from scaling to positive scores; r3 divides by both nonzero lengths. These details appear in the exemplar and the last two lesson steps. A blind response may correctly distinguish angle signs without explicitly naming the fixed-length maximum.
- `dot-recall-weighted-total-say` · `rubric[meaning,rule], exemplar` — meaning and rule match the first step “Multiply matching numbers and add”. The exemplar's weights describe one use; for arbitrary vectors agreement of coordinate roles is sufficient, as in the blind answer.
- `dot-recall-weighted-total-contrast` · `options[a,b,c], solution` — b gives a negative change in age contribution. a matches a positive coefficient, and c a zero coefficient. It is the age term's isolated contribution that the prompt asks about.
- `dot-recall-weighted-total-formula` · `answer, variables, solution` — At (1,2),(3,4), the keyed matched-products expression gives 11; crossing coordinates would give 10. It also gives 0 for an orthogonal pair.
- `dot-recall-alignment-say` · `rubric[meaning,rule], exemplar` — meaning multiplies the signed projection onto the reference by its length. rule associates negative sign with an angle greater than 90°. The exemplar and middle lesson step use the same orientation. Scalar projection onto b requires b≠0, an implicit prerequisite missing from this recall stem.
- `dot-recall-alignment-contrast` · `options[a,b,c], solution` — c stays fixed because the unit direction is unchanged. a doubles (positive projection rules out the degenerate zero case) and b doubles directly.
- `dot-recall-alignment-formula` · `answer, variables, solution` — sL matches the projection identity. At s=−2,L=3, it gives a signed dot of −6; the stored range excludes zero reference length.
- `dot-recall-direction-only-say` · `rubric[meaning,rule], exemplar` — meaning and rule match the third lesson step and exemplar. Both vectors must have nonzero norm; multiplying either one by a positive scalar cancels from numerator and denominator.
- `dot-recall-direction-only-contrast` · `options[a,b,c], solution` — b requires angle 0, not equal distances as in a. Orthogonality as in c would give 0. All positive relative length factors are possible.
- `dot-recall-direction-only-formula` · `answer, variables, solution` — d/(u*v) removes both magnitudes; with d=1,u=2,v=4 the result is 1/8, whereas multiplying by v after dividing by u gives 2.
- `dot-review-wind-bearing` · `options[a,b,c], solution` — b ranks by cosθ, decreasing in the angle on [0,π]. a favors speed, c uses speed alone. A unit aligned wind has dot 1 on a unit course, while a speed-4 wind at 60° has dot 2 despite worse alignment.

## Independent recheck after edits

- `dot-arrow-alignment-basics.options[b].feedback` now uses coincident tips of two equal unit vectors. Their distance is zero and their dot is one, refuting the proposed positive-means-far rule.
- `dotp-reverse.options[a].text` and its feedback now use multiplication by −1, which includes zero component products. For (2,0) and (3,1), reversal changes the products (6,0) to (−6,0).
- `dot-recall-alignment-say.prompt` now specifies both vectors are nonzero. This guarantees the projection axis and the angle used in the rubric are defined.
