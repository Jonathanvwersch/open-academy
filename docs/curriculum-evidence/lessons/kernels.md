# Kernels

[James et al., ch. 9, margins, kernels and hinge loss](https://hastie.su.domains/ISLR2/Slides/Ch9_Support_Vector_Machines.pdf)

| Passage and checked fields | Verification |
|---|---|
| kernels-dot-products — tldr L20, explain L24, A function of two inputs L25, Two ways to compare the same examples L33, figure/accessible description L42, Skip the feature vectors L63, worked L68 | For (1,2) and (2,1), squaring the original dot product gives 16, equal to the dot product of the four explicit quadratic feature coordinates. |
| kernels-nearby-scores — tldr L90, explain L94, Turn distance into a comparison L95, figure/accessible description L112, Give each comparison a signed weight L132, worked L141 | For γ=ln2 the RBF gives 1/2 and 1/16 at distances one and two. Opposite signed coefficients yield score +7/16. |
| kernels-validity — tldr L162, explain L167, Put every pair in a table L168, What the table must satisfy L172, The cost of storing comparisons L193, worked L196 | Every real feature-map Gram matrix is symmetric PSD because cᵀGc is a squared norm. The diagonal-1, off-diagonal-2 example gives −2 for (1,−1), proving invalidity. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L218 | kernels-dot-products | The explicit four-dimensional feature vectors and direct computation both give 16 on the example pair. |
| Bullet 2, L219 | kernels-dot-products | Expanding (Σxᵢzᵢ)² gives a sum over all ordered feature pairs, explaining the implicit mapping. |
| Bullet 3, L220 | kernels-nearby-scores | With γ=ln2, distances 1 and 2 yield .5 and .0625. Their signed difference is positive. |
| Bullet 4, L221 | kernels-validity | For any finite vector c, cᵀKc equals the squared norm of a weighted sum of mapped inputs; the example’s value −2 disproves PSD. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/kernels.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For feature map φ, K(x,z)=φ(x)·φ(z) gives a Gram matrix with nonnegative quadratic forms because aᵀKa=‖Σaᵢφ(xᵢ)‖².

- Opening L13 (“A kernel is a function that returns the inner…”) → kernels-dot-products, L31 (“The brackets mean an inner product . For finite vectors of real…”).
- Opening L15 (“Suppose a spam classifier picks up on messages…”) → kernels-nearby-scores, L142 (“Let's score messages using one feature, how often the word…”).
- Recap L7, matrices. An m×n matrix acts on n components to produce m row dot products. Multiplying a batch by a weight matrix reuses its columns for all examples. [Prerequisite lesson](../../../content/lessons/matrices.yaml).
- Recap L9, svm. With score w·x+b, the boundary is score zero and y times score is the signed functional margin for labels ±1. [Prerequisite lesson](../../../content/lessons/svm.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| kernels-dot-products | L21 → L27, L22 → L31, L23 → L78 | L42, Two routes from the same message vectors. Top: take the dot product… (visible labels include Dot the mapped vectors, Square the original dot…, 16) |
| kernels-nearby-scores | L91 → L105, L92 → L101, L93 → L136 | L112, Gaussian comparisons at distances zero, one and square root of two.… (visible labels include γ = ln 2, 1/4, Distance between inputs) |
| kernels-validity | L163 → L195, L164 → L170, L165 → L197, L166 → L191 | No embedded SVG |
