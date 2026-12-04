# Answer-field review for k-means

The field paths below are relative to each exercise ID in `content/exercises/k-means.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](k-means-blind.md).

- `km-score-objective` · `options[a,b,c], solution` — Objective uses each assigned centre. A single overall mean is fixed and intercentre distances omit member deviations.
- `km-score-why-square` · `options[a,b,c], solution` — (0−1)²=1. Signed residuals cancel whereas squared residuals can differ by point.
- `km-score-template` · `params, answer_expr, tolerance, common_wrong, solution` — Both cluster pairs lie at offsets ±a or ±b for the generated grid. Their squared sum 2a²+2b² exceeds the unsquared sum.
- `km-score-vector` · `answer, tolerance, solution, common_wrong` — Opposite deviations ±(2,3) yield 13 each. 13 uses one term and 52 doubles both.
- `km-score-labels` · `options[a,b,c], solution` — Only the supervised plan fits human spam targets; finding two cluster IDs or a distance score does not use those decisions.
- `km-update-mean` · `options[a,b,c], solution` — Differentiating sum over assigned p of ||p−μ||² gives μ=mean(p). Global mean and closest observed point solve different problems.
- `km-update-why-assign-first` · `options[a,b,c], solution` — Old centres determine argmin assignment then the mean is recomputed. The new centre can leave the observed coordinates and group sizes can change later.
- `km-update-tie-code` · `answer, tolerance, solution` — 2 and 6 go left, including 6 by equality. The code prints 4.0.
- `km-update-vector` · `answer, tolerance, solution, common_wrong` — Squared distances of (2,4) to endpoints are 20,20. Click mean 2; 1 is search mean and zero excludes the tie.
- `km-update-code` · `accept, solution` — The displayed assignment yields group [3,5]. All accepted variants compute mean. Prompt now specifies the sum and len quotient being assessed by the literal grader.
- `km-runs-choose` · `options[a,b,c], solution` — Same dataset and k make final distortions comparable. Iteration count and separation need not minimize within-group spread.
- `km-runs-why-stable` · `options[a,b,c], solution` — Preserved memberships fix means, here 9/3=3 and 15/1=15. Relative quality and gaps are unnecessary for stability.
- `km-runs-stop-code` · `accept, solution` — Python list equality tests ordered assignments elementwise. All accepted negation/reversal and zip forms have the same result for the guaranteed equal-length lists.
- `km-runs-compare-vectors` · `answer, tolerance, solution, common_wrong` — Run A distortion 4, B 16. Wrong 1 is one point only; 16 chooses the inferior run.
- `km-runs-claim` · `options[a,b,c], solution` — A is a fixed point, but B proves a lower objective achievable. Repeating from A does not imply moving to B.
- `km-review-zero` · `options[a,b,c], solution` — Nonnegative terms force each assigned distance to vanish individually. Other centres and global mean can differ.
- `km-review-unchanged-score` · `options[a,b,c], solution` — Only one term changes assignment, and its distances are tied. Group counts do not change any other fixed-centre contributions.
- `km-review-pairwise` · `answer, tolerance, solution, common_wrong` — Ordered-pair sum 72 divided by size 2 is 36, twice the SSE to the mean 6; wrong numbers 72 and 18 each match a different quantity.
- `km-review-update-cost` · `answer, tolerance, solution, common_wrong` — Old SSE 10 and new 8 yield decrease 2. Neither endpoint score itself is the decrease.
- `km-review-update-code` · `answer, tolerance, solution` — Values above midpoint 5 go right: (7+9)/2=8.
- `km-review-score-code` · `answer, tolerance, solution` — 1+1+4+4=10, independent of loop indexing convention as paired centres are in the specified order.
- `km-recall-score-explain` · `rubric[term,sum], exemplar` — Exemplar states both per-point squared distance to its own centre and summing over all points.
- `km-recall-score-contrast` · `options[a,b,c], solution` — Updating a centre produces a vector and assignment a cluster ID; only distortion is the total score.
- `km-recall-score-formula` · `answer, variables, solution` — Sum of the two squared offsets about m matches the independent polynomial across the variable domain.
- `km-recall-update-explain` · `rubric[assignment,update], exemplar` — Revised assignment criterion to accept either Euclidean or squared Euclidean distance for choosing nearest: nonnegative squaring preserves argmin, including ties. Update criterion requires coordinatewise mean.
- `km-recall-update-contrast` · `options[a,b,c], solution` — Current centres stay fixed only during assignment, whereas update can move them and initialization sets them.
- `km-recall-update-formula` · `answer, variables, solution` — Coordinatewise mean of two gives (a+b)/2, including negative or identical entries.
- `km-recall-runs-explain` · `rubric[starts,select], exemplar` — Criteria and exemplar cover dependence on initialization and choosing minimum attained final distortion.
- `km-recall-runs-contrast` · `options[a,b,c], solution` — Fixed tie-breaking and unchanged memberships leave each mean fixed. Positive distances and how centres were seeded are inconclusive.
- `km-recall-runs-claim` · `options[a,b,c], solution` — Each coordinate-minimization step is nonincreasing, without guaranteeing global optimum or constant group sizes.
- `km-explain` · `rubric[score,assign,update,choose], exemplar` — All four rubric criteria appear in exemplar: objective, assignment, mean update, and best stable result over starts.

Independent recheck of km-recall-update-explain. Distances 3 and 4 give squared distances 9 and 16, preserving which center is nearer; exact ties are also unaffected by squaring. Both assignment explanations are valid.

Rechecked km-update-code. For a nonempty group with values [3,5], sum(group)/len(group) gives 4, the minimizer of (c−3)²+(c−5)². The new stem specifies the quotient form and the nonempty domain.
