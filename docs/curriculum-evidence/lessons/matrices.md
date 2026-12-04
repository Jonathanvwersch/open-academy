# Matrices

[Goodfellow, Bengio and Courville, §§2.1–2.5, arrays, multiplication and norms](https://www.deeplearningbook.org/contents/linear_algebra.html)

| Passage and checked fields | Verification |
|---|---|
| mat-rows-shapes — tldr L18, explain L23, Two houses in one grid L24, figure/accessible description L31, One dot product per row L60, How many answers come out L72, worked L81 | Two rows dotted with the same three weights give 310 and 215. The output length equals the row count. |
| mat-matrix-products — tldr L119, explain L124, A second prediction for each house L125, figure/accessible description L132, Each entry is a row times a column L167, Which shapes fit together L177, worked L187, Adjust each house's predictions L222 | A (2×3)(3×2) product has four entries. Row one times the rent column is 1200+150−100=1250. Each output bias applies to its column. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L250 | mat-rows-shapes | A 2×3 table acting on a three-vector gives two scalars, one dot product per row. |
| Bullet 2, L251 | mat-matrix-products | Summing AᵢₖBₖⱼ over the common coordinate produces entry (i,j). The unmatched outer dimensions remain. |
| Bullet 3, L252 | mat-matrix-products | Placing output-specific weight vectors in columns yields all predictions in one matrix product. |
| Bullet 4, L253 | mat-matrix-products | Adding the same output bias row to each example changes individual output columns by their specified offsets. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/matrices.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. An m×n matrix acts on n components to produce m row dot products. Multiplying a batch by a weight matrix reuses its columns for all examples.

- Opening L11 (“A matrix is a rectangular grid of numbers,…”) → mat-rows-shapes, L62 (“A matrix is a rectangular grid of numbers. Each number in it is…”).
- Opening L13 (“We'll use two houses with known measurements. A…”) → mat-matrix-products, L175 (“Each house row pairs with both columns of W . The first dot…”).
- Recap L7, dot-product. (1,2)·(3,4)=11. Doubling one vector doubles the dot product. Dividing by both nonzero lengths removes this scale dependence. [Prerequisite lesson](../../../content/lessons/dot-product.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mat-rows-shapes | L19 → L82, L20 → L62, L21 → L66, L22 → L86 | L31, House rows (12, 3, 20) and (8, 2, 5) are each dotted with weights… (visible labels include area, w, Xw: 2 entries) |
| mat-matrix-products | L120 → L192, L121 → L129, L122 → L220, L123 → L229 | L132, Row 1 of X, house 1 at (12, 3, 20) in blue, is dotted with column 2… (visible labels include area, 25, row 1 of X · column 2 of…) |
