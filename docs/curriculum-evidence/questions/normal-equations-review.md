# Answer-field review for normal-equations

The field paths below are relative to each exercise ID in `content/exercises/normal-equations.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](normal-equations-blind.md).

- `ne-matrix-basics` · `options[a,b,c], solution` — Multiplying [1,x] by [b,w] gives b+xw. Reversing the row gives xb+w and a leading zero discards b.
- `ne-matrix-ones` · `options[a,b,c], solution` — The lesson bias is 2 ms, so the multiplier 1 adds b once. The feature column, not the constant column, applies the other weight.
- `ne-loss-template` · `tolerance, params, answer_expr, common_wrong, solution` — For a=3…7, residuals at 1,2 are a+3 and 2a+1. The key halves the sum of their squares and the wrong-answer explanation identifies the missing half.
- `ne-loss-fixed` · `answer, tolerance, solution` — Predictions 0 and 6 minus 1 and 3 give residuals −1 and 3. The half sum is 5.
- `ne-matrix-double-bias` · `options[a,b,c], solution` — Xθ+b equals 2b+wx. This changes neither the sign of every prediction nor the coefficient on wx.
- `ne-loss-token-rate` · `answer, tolerance, solution` — Predictions 2+3=5 and 2+9−1=10 give errors 1 and 2. Half their squared norm is 2.5.
- `ne-equations-basics` · `options[a,b,c], solution` — Stationarity is Xᵀr=0, not r=0 or mutually orthogonal columns. Each component is a parameter derivative.
- `ne-equations-middle-miss` · `options[a,b,c], solution` — The lesson's middle measurement was 5, prediction 2, residual −3. Multiplying this by bias entry one and feature entry zero distinguishes c from a,b.
- `ne-slope-template` · `tolerance, params, answer_expr, common_wrong, solution` — The residuals are −4 and 5−t. Their feature dot product is 4+10−2t for t=8…11. Negating this corresponds to reversing the residual definition.
- `ne-slope-fixed` · `answer, tolerance, solution` — Predictions 1,5,9 minus targets 2,4,8 give −1,1,1. Bias-column ones sum those to 1.
- `ne-equations-sum-trap` · `options[a,b,c], solution` — Residual dot products with [1,1] and [−1,1] are zero and four, respectively. A residual sum only checks the intercept.
- `ne-slope-token-rate` · `answer, tolerance, solution` — Residuals [1,−2,−1] dotted with [1,2,0] give −3. The zero in the third feature entry removes that observation's contribution.
- `ne-solve-basics` · `options[a,b,c], solution` — Full rank is equivalent to every nonzero parameter change altering some prediction. Exact interpolation and nonorthogonal column pairs establish neither necessity nor sufficiency. Added the norm identity to the solution to prove both directions.
- `ne-solve-zero-entry` · `options[a,b,c], solution` — With inputs [−1,0,1], all three products with ones sum to zero. Only one middle product vanishes; the dot with targets 1,5,3 is 2 on the right-hand side.
- `ne-solve-template` · `tolerance, params, answer_expr, common_wrong, solution` — For t=8…12, feature norm squared is 2, feature sum zero and target dot t−2. The key divides by 2, which the wrong response omits.
- `ne-solve-elimination` · `answer, tolerance, solution` — Normal equations 3b+3w=15, 3b+5w=22 yield 2w=7. The independent centered-input calculation agrees.
- `ne-solve-duplicate` · `options[a,b,c], solution` — Duplicate columns yield exactly the same available predictions as a single combined weight. No change in intercept or reduction in minimum error is required.
- `ne-solve-redundant-score` · `answer, tolerance, solution` — The centered feature's target dot is 5, squared norm 2. Deducting the supplied first weight −1 from combined 2.5 gives 3.5.
- `ne-review-order` · `options[a,b,c], solution` — Row position determines pairing. Permuting y alone neither restores original pairings nor averages targets.
- `ne-review-flat-direction` · `options[a,b,c], solution` — Xd=0 preserves each prediction and residual at the minimizer; both rising and falling loss contradict equality.
- `ne-review-bias-only` · `answer, tolerance, solution` — The intercept equation sums four residuals to zero: 4b−28=0.
- `ne-review-loss-change` · `answer, tolerance, solution` — The cross term vanishes because r is perpendicular to the linear prediction space at the unconstrained optimum. Then 4+½(2²+4²)=14. Revised stem specifies these assumptions; nonlinear predictions need not obey this identity.
- `ne-explain-fit` · `rubric[loss,gradient,uniqueness], exemplar, solution` — All three required criteria match the half-sum loss gradient, stationarity condition and full-rank uniqueness. The exemplar and solution give consistent equations and distinguish normalization.
- `ne-recall-matrix-say` · `rubric[row,bias], exemplar, solution` — The row and bias criteria identify one example and its unit intercept entry, as in the exemplar and solution.
- `ne-recall-matrix-contrast` · `options[a,b,c], solution` — Xθ−y is an n-vector of signed residuals. Squaring changes its entries; multiplying by Xᵀ aggregates into parameter slopes.
- `ne-recall-matrix-formula` · `accept, regex, solution` — Xθ has the right one-entry-per-example shape. Production text grading awarded 1 for Xθ and (Xtheta), 0 for Xtheta), (Xtheta and yX. All listed accepts scored 1.
- `ne-recall-equations-say` · `rubric[dot,zero], exemplar, solution` — For a parameter j, derivative is ΣᵢXᵢⱼrᵢ, the column-residual dot product; each is zero at the minimum. Both required ideas appear in the exemplar and solution.
- `ne-recall-equations-contrast` · `options[a,b,c], solution` — Orthogonality to all columns nulls the cross term in every loss displacement. A zero weight need not have zero slope, and equal extreme magnitudes omit other residuals and columns.
- `ne-recall-equations-formula` · `accept, regex, solution` — Right side must be Xᵀy. Production grading after repair awarded 1 for XT y, (X^T y), (X transpose) y and ((X transpose) y). A missing opening or closing parenthesis and y X^T earned 0; all listed accepts earned 1.
- `ne-recall-solve-say` · `rubric[zero,unique], exemplar, solution` — Both criteria connect Xd=0 to two distinct minimizers differing by d≠0. The exemplar preserves all predictions and the minimum loss.
- `ne-recall-solve-contrast` · `options[a,b,c], solution` — Identical columns permit cancelling coefficient increments; repeated rows can still span the parameter space and repeated targets never change XᵀX.
- `ne-recall-solve-formula` · `accept, regex, solution` — The coefficient matrix is XᵀX. Production grading after repair awarded 1 for XT X, (X^T X), (X transpose) X and ((X transpose) X). A missing opening or closing parenthesis and X X^T earned 0; all listed accepts earned 1.

Independent recheck. For unconstrained least squares the residual r at an optimum satisfies Xᵀr=0. Expanding ||r+Xd||² makes the cross term vanish for every parameter displacement d. If Xd=0 then XᵀXd=0; conversely XᵀXd=0 implies 0=dᵀXᵀXd=||Xd||². This establishes the two solution explanations for ne-review-loss-change and ne-solve-basics. In the production grader each formula accepted the requested plain XT with the correct right operand both bare and inside a pair of parentheses, and rejected opening-only, closing-only and reversed-order expressions.
