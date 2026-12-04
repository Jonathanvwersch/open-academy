# Independent answers for kernels

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `kernels-dot-basics` — b. Kernel returns φ(x)·φ(z).
- `kernels-dot-self` — c. (u+v)² expands to u²+uv+vu+v², which is the same four-entry inner product.
- `kernels-dot-template` — 25=(3+2)².
- `kernels-dot-error` — a. Missing 2x1x2z1z2 from the two cross terms.
- `kernels-dot-transfer` — 30. Updated inner product 5, quadratic 25.
- `kernels-rbf-basics` — c. Fixed positive squared distance makes −γd² decrease as γ grows.
- `kernels-rbf-self` — a. With equal absolute weights the kernel determines the magnitude of each contribution.
- `kernels-rbf-template` — 1/32, since d²=5 and e^(−5ln2)=2^−5.
- `kernels-rbf-score` — −7/16. Weighted scores −1/2+1/16.
- `kernels-rbf-transfer` — 0. −1/4+4/16=0.
- `kernels-valid-basics` — b. Gram matrix must be symmetric and cᵀGc≥0 for every c on every finite list.
- `kernels-valid-self` — a. A negative value contradicts nonnegative squared norm for any coefficient vector.
- `kernels-valid-template` — −9=3+12−24.
- `kernels-valid-order` — b. Asymmetry precludes a real inner product.
- `kernels-valid-transfer` — 0. Three diagonal contributions 6, cross contribution 2×3×1×(−1)=−6.
- `kernels-review-dot-order` — b. Compute original dot and square; avoids explicit quadratic features.
- `kernels-review-valid-sample` — c. The Gram property on one sample need not hold on all input lists.
- `kernels-review-linear-negative` — −2=2−4.
- `kernels-review-rbf-vector` — 1/16. Squared distance 2, exponent −4ln2.
- `kernels-review-valid-weight` — −2=1+1−4.
- `kernels-recall-dot-say` — It computes an inner product between feature-space representations of the two inputs. The kernel trick evaluates that inner product directly on their original representations without forming the full feature vectors.
- `kernels-recall-dot-contrast` — c. Linear kernel gives ordinary original dot.
- `kernels-recall-dot-formula` — (x*z)^2.
- `kernels-recall-rbf-say` — The Gaussian kernel is exp(−γd²), equal to 1 at coincidence and decreasing with distance. Larger positive γ makes similarities decay faster with distance.
- `kernels-recall-rbf-contrast` — b. Only RBF depends solely on pairwise distance.
- `kernels-recall-rbf-formula` — exp(-gamma*d^2).
- `kernels-recall-valid-say` — For every finite list the Gram matrix is symmetric (swapping pair order changes nothing) and positive semidefinite (every real coefficient vector yields cᵀGc≥0).
- `kernels-recall-valid-contrast` — a. Negative off-diagonals are allowed, but a negative quadratic form is impossible.
- `kernels-recall-valid-formula` — c^T G c
- `kernels-explain` — The kernel returns φ(x)·φ(z). The trick computes it from the original inputs without explicitly constructing the feature representation. A single input list giving asymmetric comparisons or a real c with cᵀGc<0 disproves validity.
