# determinants

This topic enters the five AI courses through a hard prerequisite. [Lesson YAML](../../../content/lessons/determinants.yaml) · [Goodfellow, Bengio and Courville, §2.11](https://www.deeplearningbook.org/contents/linear_algebra.html)

| Field occurrence in lesson YAML | Independent check |
|---|---|
| Objective L3, recap L7, opening L8 | Matrix row dot products give (ax+by,cx+dy). Areas compare via absolute determinant. In higher dimension the geometric quantity is volume. |
| det-area-orientation, TLDR L20, L21, L22, explanation L24, L69, worked L78, figures and accessible descriptions L42 | The three drawings represent diagonal matrices (2,4), (−2,4) and (−1,−1). Signed products 8,−8,1 distinguish changing area from reversing orientation. |
| det-two-by-two, TLDR L104, L105, L106, explanation L108, L145, L173, worked L176, figures and accessible descriptions L122 | The bounding rectangle area is 12. Removing 2+2+1.5+1.5 leaves 5, also 3×2−1×1. Swapping the two column arrows negates the signed area. |
| det-zero-collapse, TLDR L217, L218, L219, explanation L221, L247, L253, worked L293, figures and accessible descriptions L228, L272 | (2,1;0,0) sends both (1,0) and (0,2) to (2,0). Its unit square maps to segment [0,3]. In the second diagram (4,3)=(3,1)+(1,2). The two independent columns ensure uniqueness. |
| det-pivots, TLDR L318, L319, L320, explanation L322, L349, L355, worked L362, figures and accessible descriptions L333 | The shear (x,y)↦(x+y,y) preserves base 2 and height 3. Adding a multiple of a row preserves the alternating multilinear determinant. One swap reverses sign. For the worked matrix subtracting twice the first row yields pivots 2,3, product 6. |
| Summary bullet 1, L400 | The three drawings represent diagonal matrices (2,4), (−2,4) and (−1,−1). Signed products 8,−8,1 distinguish changing area from reversing orientation. |
| Summary bullet 2, L401 | The bounding rectangle area is 12. Removing 2+2+1.5+1.5 leaves 5, also 3×2−1×1. Swapping the two column arrows negates the signed area. |
| Summary bullet 3, L402 | (2,1;0,0) sends both (1,0) and (0,2) to (2,0). Its unit square maps to segment [0,3]. In the second diagram (4,3)=(3,1)+(1,2). The two independent columns ensure uniqueness. |
| Summary bullet 4, L403 | The shear (x,y)↦(x+y,y) preserves base 2 and height 3. Adding a multiple of a row preserves the alternating multilinear determinant. One swap reverses sign. For the worked matrix subtracting twice the first row yields pivots 2,3, product 6. |

Every SVG was rendered. The figure rows above identify the depicted quantities, plotted coordinates or transformations checked against the accessible descriptions.

## Opening and recap checks

- Opening L11. A diagonal 2D map with entries −2 and 4 has signed area scale −8. For a 3D map the analogous determinant factor acts on volume.
- Opening L13. Replacing a nonzero second column by a duplicate creates a nonzero null vector (1,−1); any inputs differing by it become indistinguishable.
- Recap L7. For A with rows (3,1),(1,2), applying the two row dot products to (1,1) gives (4,3).
