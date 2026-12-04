# Matrices

[Goodfellow, Bengio and Courville, §§2.1–2.5, arrays, multiplication and norms](https://www.deeplearningbook.org/contents/linear_algebra.html)

| Passage and checked fields | Verification |
|---|---|
| mat-rows-shapes — tldr L18, explain L23, Two houses in one grid L24, figure/accessible description L31, One dot product per row L60, How many answers come out L72, worked L81 | Two rows dotted with the same three weights give 310 and 215. The output length equals the row count. |
| mat-matrix-products — tldr L119, explain L124, A second prediction for each house L125, figure/accessible description L132, Each entry is a row times a column L167, Which shapes fit together L177, worked L187, Adjust each house's predictions L222 | A (2×3)(3×2) product has four entries. Row one times the rent column is 1200+150−100=1250. Each output bias applies to its column. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
