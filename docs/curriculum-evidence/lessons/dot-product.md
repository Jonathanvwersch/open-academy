# Dot product

[Goodfellow, Bengio and Courville, §§2.1–2.5, arrays, multiplication and norms](https://www.deeplearningbook.org/contents/linear_algebra.html)

| Passage and checked fields | Verification |
|---|---|
| dot-weighted-total — tldr L18, explain L22, The general rule L23, Scoring a quiz L31, figure/accessible description L38, Weights L90, worked L95 | Quiz score 18+0−2=16. The house score uses the stated area units, 300+30−20=310. |
| dot-arrow-alignment — tldr L137, explain L142, How far one vector goes along another L143, figure/accessible description L160, Why the length of the second vector matters L188, figure/accessible description L208, What the sign tells us L228, worked L239 | (7,1)·(6,8)=50. Dividing by length 10 gives projection length 5. The projection (3,4) is perpendicular to residual (4,−3). |
| dot-direction-only — tldr L277, explain L281, A score for the angle L282, figure/accessible description L293, Why we divide by both lengths L318, Comparing word counts L335, Limitations L339, worked L342 | Cosines 12/(5×4) and 48/(10×8) both equal .6. Direction-only comparison requires nonzero norms. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L371 | dot-weighted-total | Matching quiz entries give 6×3+2×0−2=16. |
| Bullet 2, L372 | dot-arrow-alignment | For b≠0, a·b divided by its length is signed projected length. Orthogonal coordinates give zero; the zero vector need not have an angle. |
| Bullet 3, L373 | dot-direction-only | Dividing by both lengths leaves .6 in the scaled version of the example. Cauchy–Schwarz bounds the quotient in [−1,1]. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/dot-product.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. (1,2)·(3,4)=11. Doubling one vector doubles the dot product. Dividing by both nonzero lengths removes this scale dependence.

- Opening L11 (“The dot product gives a single number from two…”) → dot-direction-only, L345 (“1. Multiply matching components and add. The dot product goes on…”).
- Opening L13 (“A program can estimate a house's price by…”) → dot-direction-only, L337 (“Suppose a search program counts the words “red” and “apple”, in…”).
- Recap L7, vectors. Length of (3,4) is 5. Coordinatewise addition combines corresponding entries, so (3,4)+(1,−1)=(4,3). [Prerequisite lesson](../../../content/lessons/vectors.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| dot-weighted-total | L19 → L35, L20 → L33, L21 → L88 | L38, Quiz counts c = (6, 2, 2) for correct, skipped and wrong answers sit… (visible labels include correct, 0, quiz score) |
| dot-arrow-alignment | L138 → L145, L139 → L145, L140 → L145, L141 → L201 | L160, Three panels, each with the blue arrow b = (1,0) pointing right. The… (visible labels include a = (3,4), a·b = 0, b = (1,0) in every panel); L208, The blue arrow b = (6,8), of length 10, and the green arrow a =… (visible labels include origin, a = (7,1), shadow 5) |
| dot-direction-only | L278 → L320, L279 → L286, L280 → L286 | L293, Two panels with the same angle θ between the arrows. Left: a = (3,4)… (visible labels include θ, θ, score 48 ÷ 80 = 0.6) |
