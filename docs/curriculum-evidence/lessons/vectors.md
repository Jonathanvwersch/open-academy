# Vectors

[Goodfellow, Bengio and Courville, §§2.1–2.5, arrays, multiplication and norms](https://www.deeplearningbook.org/contents/linear_algebra.html)

| Passage and checked fields | Verification |
|---|---|
| vec-points-moves — tldr L15, explain L19, Two moves on a canvas L20, figure/accessible description L27, Vectors and their components L62, Adding two moves L70, Lists of measurements L78, worked L85 | Componentwise addition gives (3,4), the endpoint of the translated second arrow. |
| vec-change-move — tldr L111, explain L115, Longer, shorter and backwards L116, figure/accessible description L123, Scaling a vector L147, Subtracting vectors L166, figure/accessible description L175, worked L201 | 2b=(4,2), −b=(−2,−1) and b+(−1,2)=(1,3). |
| vec-length-distance — tldr L230, explain L235, How far is the cursor from the origin? L236, figure/accessible description L244, The length of any vector L280, The distance between two points L288, When different units distort distance L292, worked L297 | Both a (3,4) displacement and the displacement from (1,1) to (4,5) have Euclidean length five. Changing a feature’s units can change distance rankings. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L328 | vec-points-moves | The two coordinates (1,3) denote a distinct move from (3,1). The same array can encode a point or measured features depending on context. |
| Bullet 2, L329 | vec-change-move | Reversing (2,1) gives (−2,−1); adding that to (1,3) gives (−1,2). |
| Bullet 3, L330 | vec-length-distance | The displacement (4,5)−(1,1)=(3,4) has length five. |
| Bullet 4, L331 | vec-length-distance | Dividing by nonzero feature scales changes the effective Euclidean distance metric. Units otherwise give large-range features disproportionate influence. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/vectors.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Length of (3,4) is 5. Coordinatewise addition combines corresponding entries, so (3,4)+(1,−1)=(4,3).

- Opening L8 (“A vector in this lesson is an ordered list of…”) → vec-change-move, L149 (“Multiplying a vector by a number is called scaling , and the…”).
- Opening L10 (“To draw a cursor move, count two pixels right…”) → vec-points-moves, L80 (“A feature vector is a list of measurements of one thing. For a…”).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| vec-points-moves | L16 → L22, L17 → L72, L18 → L22 | L27, A canvas grid with the origin at (0,0), positive horizontal… (visible labels include 1, 4, up) |
| vec-change-move | L112 → L149, L113 → L164, L114 → L200 | L123, Arrows from the origin. The green arrow b = (2,1). The orange arrow… (visible labels include b = (2,1), −b = (−2,−1), (0,0)); L175, Two arrows from the origin, the blue a = (1,3) and the green b =… (visible labels include (0,0), a − b = (−1,2), of b to the tip of a) |
| vec-length-distance | L231 → L290, L232 → L240, L233 → L242, L234 → L309 | L244, Left: the orange arrow (3,4) from the origin is the longest side of a… (visible labels include length of an arrow, p = (1,1), (0,0)) |
