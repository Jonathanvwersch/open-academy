# inverses-linear-systems

This topic enters the five AI courses through a hard prerequisite. [Lesson YAML](../../../content/lessons/inverses-linear-systems.yaml) · [Goodfellow, Bengio and Courville, §§2.1–2.4](https://www.deeplearningbook.org/contents/linear_algebra.html)

| Field occurrence in lesson YAML | Independent check |
|---|---|
| Objective L3, recap L7, opening L8 | Row swaps preserve solution sets and reverse the determinant. Subtracting the two coffee/tea totals gives coffee 3, tea 2. The transpose enters least squares through Aᵀr=0. |
| inv-identity-inverse, TLDR L21, L22, L23, explanation L25, L37, L70, L88, worked L102, figures and accessible descriptions L50 | (2,1;1,1) has determinant 1. Its inverse (1,−1;−1,2) sends (8,5) to (3,2) as drawn. Multiplication in either order gives I. Inverting AB by B⁻¹A⁻¹ cancels the inner then outer factors. |
| inv-elimination, TLDR L139, L140, L141, L142, explanation L144, L165, L171, worked L183, figures and accessible descriptions L153 | In the displayed augmented matrix, (3,2,4) yields row totals 8,10,44. Swapping rows and subtracting multiples are reversible if applied to both sides. A zero coefficient row with nonzero RHS is inconsistent. |
| inv-transpose, TLDR L228, L229, L230, L231, explanation L233, L261, L272, L287, worked L296, figures and accessible descriptions L244 | In the diagram transposing rows (1,2,3),(4,5,6) gives columns with those triples. (AB)ᵀ has entries Σ A_jk B_ki, also (BᵀAᵀ)_ij. AᵀA collects symmetric column dot products (1,2;2,5) in the worked example. |
| Summary bullet 1, L347 | (2,1;1,1) has determinant 1. Its inverse (1,−1;−1,2) sends (8,5) to (3,2) as drawn. Multiplication in either order gives I. Inverting AB by B⁻¹A⁻¹ cancels the inner then outer factors. |
| Summary bullet 2, L348 | In the displayed augmented matrix, (3,2,4) yields row totals 8,10,44. Swapping rows and subtracting multiples are reversible if applied to both sides. A zero coefficient row with nonzero RHS is inconsistent. |
| Summary bullet 3, L349 | In the diagram transposing rows (1,2,3),(4,5,6) gives columns with those triples. (AB)ᵀ has entries Σ A_jk B_ki, also (BᵀAᵀ)_ij. AᵀA collects symmetric column dot products (1,2;2,5) in the worked example. |

Every SVG was rendered. The figure rows above identify the depicted quantities, plotted coordinates or transformations checked against the accessible descriptions.

## Opening and recap checks

- Opening L11. If BA=AB=I, B(Ax)=x and A(By)=y.
- Opening L13. Subtracting coffee-plus-tea=5 from twice-coffee-plus-tea=8 gives coffee=3, tea=2. Both totals are recovered.
- Opening L15. Swapping matrix indices turns residual orthogonality to each design column into the equation Aᵀr=0 used in least squares.
- Recap L7. After one row swap the determinant changes sign, adding a row multiple preserves it, and the pivots of the resulting triangular matrix multiply to its determinant. A nonzero product implies invertibility.
