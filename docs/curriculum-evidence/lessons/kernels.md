# Kernels

[James et al., ch. 9, margins, kernels and hinge loss](https://hastie.su.domains/ISLR2/Slides/Ch9_Support_Vector_Machines.pdf)

| Passage and checked fields | Verification |
|---|---|
| kernels-dot-products — tldr L20, explain L24, A function of two inputs L25, Two ways to compare the same examples L33, figure/accessible description L42, Skip the feature vectors L63, worked L68 | For (1,2) and (2,1), squaring the original dot product gives 16, equal to the dot product of the four explicit quadratic feature coordinates. |
| kernels-nearby-scores — tldr L90, explain L94, Turn distance into a comparison L95, figure/accessible description L112, Give each comparison a signed weight L132, worked L141 | For γ=ln2 the RBF gives 1/2 and 1/16 at distances one and two. Opposite signed coefficients yield score +7/16. |
| kernels-validity — tldr L162, explain L167, Put every pair in a table L168, What the table must satisfy L172, The cost of storing comparisons L193, worked L196 | Every real feature-map Gram matrix is symmetric PSD because cᵀGc is a squared norm. The diagonal-1, off-diagonal-2 example gives −2 for (1,−1), proving invalidity. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
