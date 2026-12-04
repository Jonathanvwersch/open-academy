# Independent answers for normal-equations

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `ne-matrix-basics` — b. [1,x] dotted with [b,w] gives b+wx.
- `ne-matrix-ones` — a. The factor 1 multiplies b in every row.
- `ne-loss-template` — 125. Half of (11−2)²+(17−4)² = (81+169)/2.
- `ne-loss-fixed` — 5. Half of (0−1)²+(6−3)²=(1+9)/2.
- `ne-matrix-double-bias` — c. Xθ already includes the bias, so the result is 2b+wx.
- `ne-loss-token-rate` — 2.5. Predictions 5 and 10 give residuals 1 and 2.
- `ne-equations-basics` — b. Xᵀr=0 simultaneously zeroes every parameter slope.
- `ne-equations-middle-miss` — c. The associated column entries 1 and 0 multiply its residual.
- `ne-slope-template` — −6. Sum (−1−3)(−1)+(5−10)2 = 4−10.
- `ne-slope-fixed` — 1. The residuals −1,+1,+1 sum to one.
- `ne-equations-sum-trap` — a. Sum of residuals is 0 but their feature-weighted sum is 4.
- `ne-slope-token-rate` — −3. Residuals 1,−2,−1 times first inputs 1,2,0 give 1−4.
- `ne-solve-basics` — c. Full column rank means ker X is trivial, equivalent to an invertible Gram matrix.
- `ne-solve-zero-entry` — b. The ones column dotted with the centered feature is zero.
- `ne-solve-template` — 4.5. The centered design gives (11−2)/2.
- `ne-solve-elimination` — 3.5. Centered inputs −1,0,1 give (9−2)/2.
- `ne-solve-duplicate` — a. Both designs yield exactly the same column space and fitted projection.
- `ne-solve-redundant-score` — 3.5. Total fitted coefficient (8−3)/2=2.5, so the second is 2.5−(−1).
- `ne-review-order` — a. Coordinates are paired positionally with the permuted target vector.
- `ne-review-flat-direction` — c. X(θ*+d)=Xθ* so all residuals and loss remain the same.
- `ne-review-bias-only` — 7. The mean is 28/4.
- `ne-review-loss-change` — 14. Residual at a minimum is orthogonal to any prediction displacement, so add (4+16)/2.
- `ne-explain-fit` — Minimize the sum of squared residuals. For half that objective the gradient is Xᵀ(Xθ−y); setting it to zero yields XᵀXθ=Xᵀy. Full column rank is necessary and sufficient for the minimizer to be unique.
- `ne-recall-matrix-say` — Each row represents one observation's feature values in coefficient order, with a 1 in the fitted bias's column.
- `ne-recall-matrix-contrast` — c. It contains one signed prediction-minus-target residual per observation.
- `ne-recall-matrix-formula` — Xtheta. Each row predicts by its dot product with the parameter vector.
- `ne-recall-equations-say` — Dot that parameter's feature column with the signed residuals; every such slope is zero at a least-squares minimum.
- `ne-recall-equations-contrast` — a. Orthogonality of residuals to every column gives the zero gradient of this convex loss.
- `ne-recall-equations-formula` — X^T y.
- `ne-recall-solve-say` — Exactly when the change d is in the nullspace of X, so Xd=0. A nonzero such direction permits different minimizing parameter vectors with the same fit.
- `ne-recall-solve-contrast` — b. Two identical columns yield a nontrivial null direction, independent of row count.
- `ne-recall-solve-formula` — X^T X.
