# Answer-field review for kernels

The field paths below are relative to each exercise ID in `content/exercises/kernels.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](kernels-blind.md).

- `kernels-dot-basics` · `options[a,b,c], solution` — Same map gives a feature-space dot product, while distance uses a difference and original dot corresponds to a particular map.
- `kernels-dot-self` · `options[a,b,c], solution` — Mixed products add twice, rather than cancelling. Summing only original component squares misses two of four products.
- `kernels-dot-template` · `params, answer_expr, tolerance, common_wrong, solution` — Positive a,b imply (a+2b)² = a²+4b²+4ab, distinct from the diagnosed loss of 4ab in every generated case.
- `kernels-dot-error` · `options[a,b,c], solution` — The square-only feature map retains individual squares but omits the x1x2 and z1z2 feature interactions. No length normalization is involved.
- `kernels-dot-transfer` · `answer, tolerance, solution` — After flipping x2 the dot is 5 and quadratic 25; sum 30.
- `kernels-rbf-basics` · `options[a,b,c], solution` — Strictly positive d makes the derivative with respect to γ negative. The magnitude of the negative exponent grows.
- `kernels-rbf-self` · `options[a,b,c], solution` — For |w1|=|w2|, larger nonnegative similarity gives greater absolute contribution. Signs and bias do not decide these magnitudes.
- `kernels-rbf-template` · `params, answer_expr, tolerance, common_wrong, solution` — Squared distances 2,5,8 for all four parameter cases give 1/4,1/32,1/256; using sqrt gives distinct outcomes.
- `kernels-rbf-score` · `answer, tolerance, solution` — −2^−1+2^−4=−7/16 matches −.4375.
- `kernels-rbf-transfer` · `answer, tolerance, solution` — −2^−2+4×2^−4=0 despite different distances and weight magnitudes.
- `kernels-valid-basics` · `options[a,b,c], solution` — Only symmetry plus PSD on every finite list characterizes a real kernel; negative entries can occur and training-only checks cannot prove validity.
- `kernels-valid-self` · `options[a,b,c], solution` — Weighted test equals squared norm of sum of mapped vectors. Any weights, including zero-sum ones, qualify, and equal rows are allowed.
- `kernels-valid-template` · `params, answer_expr, tolerance, common_wrong, solution` — With c=(1,−2), diagonal contributes 5a and the two off-diagonals contribute −4b. One-sided wrong answer loses −2b on all grid points.
- `kernels-valid-order` · `options[a,b,c], solution` — Distinct document lengths give opposite-order scores 3 and 1. A diagonal-only test cannot repair asymmetry.
- `kernels-valid-transfer` · `answer, tolerance, solution` — Gc=(−1,2,1), yielding 0. This particular weight passes although other weights can fail.
- `kernels-review-dot-order` · `options[a,b,c], solution` — Dot first then square gives all mixed terms; square-first drops them and normalization computes a different quantity.
- `kernels-review-valid-sample` · `options[a,b,c], solution` — One passing matrix establishes PSD there (and on its principal submatrices), without settling every other list or larger extension.
- `kernels-review-linear-negative` · `answer, tolerance, solution` — Linear dot 2×1−4=−2, a legitimate negative cross-comparison.
- `kernels-review-rbf-vector` · `answer, tolerance, solution` — Squared distance 2 multiplied by 2ln2 yields exponent −4ln2 and result .0625.
- `kernels-review-valid-weight` · `answer, tolerance, solution` — The all-ones vector gives quadratic form −2, verifying invalidity directly.
- `kernels-recall-dot-say` · `rubric[quantity,shortcut], exemplar` — Required mapped inner product and computational shortcut both appear in exemplar.
- `kernels-recall-dot-contrast` · `options[a,b,c], solution` — Only identity-map linear kernel is the plain dot product for all inputs. Squaring or using radial distance changes it.
- `kernels-recall-dot-formula` · `answer, variables, solution` — Single-entry dot xz squared yields x²z² even for negative inputs and gives zero if either input vanishes.
- `kernels-recall-rbf-say` · `rubric[distance,setting], exemplar` — Exemplar covers value one at coincidence, decay to zero, and more localized similarity as positive γ increases.
- `kernels-recall-rbf-contrast` · `options[a,b,c], solution` — An origin shift preserves distance but can change both ordinary and squared dot products. Gaussian comparison is a function of distance alone.
- `kernels-recall-rbf-formula` · `answer, variables, solution` — The expression gives one at d=0 and exp(−γd²) for positive d on the supplied grid.
- `kernels-recall-valid-say` · `rubric[symmetry,weighted-test], exemplar` — Both universal conditions and their meanings, including all real weights, appear in exemplar.
- `kernels-recall-valid-contrast` · `options[a,b,c], solution` — Corrected prompt and solution to specify off-diagonal: a negative diagonal entry alone disproves PSD with c=e_i. A negative off-diagonal need not, e.g. the Gram matrix of +1 and −1. Negative cᵀGc always suffices.
- `kernels-recall-valid-formula` · `accept, regex, solution` — The accepted variants represent the scalar cᵀGc. Both multiplication associations and explicit multiplication signs preserve the same test.
- `kernels-explain` · `rubric[comparison,shortcut,counterexample], exemplar` — All three criteria are supported by the feature inner product, direct calculation, and either asymmetric Gram table or a negative quadratic-form witness.

Independent correction check of kernels-recall-valid-contrast. The symmetric matrix [[1,−1],[−1,1]] has quadratic form (x−y)²≥0 while [[1,−2],[−2,1]] gives −2 at (1,1). A negative off-diagonal entry is compatible with both outcomes. For a negative diagonal entry i, choosing the basis vector e_i instead gives a negative quadratic form and refutes PSD.
