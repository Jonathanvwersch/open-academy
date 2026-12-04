# Math concept descriptions and objectives

Reviewed catalog titles, descriptions and the ordered learning objectives for the concepts assigned in the five AI outlines. Each lesson link identifies the specific tasks, source passages, calculations and limitations used to check its catalog entry.

| Catalog ID | Check against the lesson |
|---|---|
| vectors | The geometric arrows and equivalent measurement lists agree under coordinatewise addition and scaling; the 3–4 displacement yields Euclidean norm 5. [Lesson passages](lessons/vectors.md) |
| dot-product | Weighted summation and cosine are computed. Projected length onto b equals a·b divided by the length of b; the clarified description preserves that distinction. The transfer question dotp-attention uses this operation. [Lesson passages](lessons/dot-product.md) |
| matrices | The products Xw and XW yield one or two outputs per row; each is a linear transformation when the separate bias is omitted. [Lesson passages](lessons/matrices.md) |
| derivatives | Shrinking the time interval gives a pointwise slope, and learners differentiate powers, exponentials, logarithms and combinations. [Lesson passages](lessons/derivatives.md) |
| partial-derivatives | Differentiating area with respect to width versus height keeps the other input fixed. The analogous two model parameters have separate slopes. [Lesson passages](lessons/partial-derivatives.md) |
| gradients | Computing (3,4) and taking its inner product with a unit vector demonstrates steepest local ascent and descent for a nonzero Euclidean gradient. [Lesson passages](lessons/gradients.md) |
| chain-rule | Serial local sensitivities multiply; shared inputs require adding the contributions of multiple paths. [Lesson passages](lessons/chain-rule.md) |
| probability-basics | The measured sales frequencies are a distribution, the weighted average is an expectation, and the restricted die outcomes demonstrate conditioning. [Lesson passages](lessons/probability-basics.md) |
| gaussian-distribution | The Gaussian scale changes the peak height and spread. The independent-dice example motivates an approximation; the delay example violates the assumed tail. Revised the universal wording. [Lesson passages](lessons/gaussian-distribution.md) |
| maximum-likelihood | Coin flips use sequence mass, exact continuous measurements use density, and rounded measurements can use interval probability. Revised the description to cover both mass and density. Gaussian MSE requires fixed common variance. [Lesson passages](lessons/maximum-likelihood.md) |
| information-theory | The learner weights the negative log of forecast probabilities by the observed distribution. Cross-entropy can score a classifier; alternatives such as hinge loss exist. The revised fields also name the precise entropy difference for KL. [Lesson passages](lessons/information-theory.md) |
| descriptive-statistics | Learners compute independent-group standard errors and flag the ten-trial normal approximation as unreliable. Updated the objective to describe uncertainty rather than a definitive decision from a small sample. [Lesson passages](lessons/descriptive-statistics.md) |
| eigen-svd | In the transformer course, the listed 2×2 example gives eigenvalues 3 and 1. SVD uses orthogonal maps that may include reflections. For example, diag(1,−1) cannot be a product of two proper rotations and a nonnegative diagonal scaling. The revised catalog and lesson objective allow both possibilities. [Lesson passages](lessons/eigen-svd.md) |

The separate mathematics course owns the following records outside the five AI outlines: determinants, inverses-linear-systems, rank-span, orthogonality-projections, change-of-basis, positive-definite, jacobians, taylor-approximation, convex-optimization, bayes-rule, common-distributions, covariance.

## Six prerequisites used in the five-course journeys

The description and ordered objectives were checked against the following computations. These are six additional topics beyond the original 121.

| Catalog ID | Evidence for description and objectives |
|---|---|
| bayes-rule | The flag table distinguishes joint .18, marginal .30 and posterior .60. The two conditional directions use different denominators. [Table and update](lessons/bayes-rule.md) |
| covariance | Four population cells give .6, the three sample pairs give covariance 2 and correlation .5, a symmetric curved example gives zero covariance without independence, and the matrix entries give total variance 12. [Four computations](lessons/covariance.md) |
| determinants | Signed area applies to the 2×2 map. The determinant is 5 by coordinate products and area subtraction. A collapsed square loses information. [Area and invertibility](lessons/determinants.md) |
| inverses-linear-systems | Multiplication in both directions checks the 2×2 inverse. The original three equations recover the augmented totals, and swapping product order gives the correct transpose. [Inverse, system and transpose](lessons/inverses-linear-systems.md) |
| rank-span | The plane has an explicit membership test, elimination yields two pivots, column dependence accounts for multiple solutions, and a product with inner width 10 has rank at most 10. Rank counts a largest linearly independent subset. [Span, rank and factorization](lessons/rank-span.md) |
| orthogonality-projections | The perpendicular residual checks the projection, a pair of unit orthogonal columns checks the inverse, and both normal equations hold for the fitted line. The projection target is the column space of the design matrix. [Projection and least squares](lessons/orthogonality-projections.md) |
