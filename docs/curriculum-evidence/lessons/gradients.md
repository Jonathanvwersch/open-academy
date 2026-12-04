# Gradients

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| grad-vector-of-partials — tldr L22, explain L26, One vector for all the slopes L27, Picture the slopes on a bowl L35, worked L40, figure/accessible description L55 | At (1.5,1) the partials of x²+2y² yield (3,4), and the contour through the point has height 4.25. |
| grad-points-uphill — tldr L73, explain L77, Walk along x first L78, figure/accessible description L83, Find the slope from a short walk L86, See how the slope changes with direction L106, Estimate a small change L116, worked L125 | Dotting (3,4) with (.06,.08) gives an estimated .5 rise. Actual rise .5164 differs by the quadratic remainder. |
| grad-steepest-descent — tldr L156, explain L161, Compare walks of equal length L162, figure/accessible description L169, The angle between our direction and the gradient L172, What if every starting slope is zero? L188, Where does the downhill arrow lead? L194, worked L199 | Over unit directions, Cauchy–Schwarz bounds slope by ±5. At a zero gradient all first-order directional derivatives vanish, which alone does not establish a minimum. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L226 | grad-vector-of-partials | The two derivatives of x²+2y² at (1.5,1) are 3 and 4 in x,y order. |
| Bullet 2, L227 | grad-points-uphill | The first-order term is ∇f·δ, with directional derivative 5 along (.6,.8). It omits the quadratic remainder. |
| Bullet 3, L228 | grad-steepest-descent | Cauchy–Schwarz gives extreme unit-direction slopes ±5 here. A zero gradient at a differentiable point need not locate a local minimum. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/gradients.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For f(x,y)=x²+2y² the gradient (2x,4y) collects slopes with the other input fixed. Unit u has directional slope u·∇f.

- Opening L15 (“A gradient is a vector of partial derivatives,…”) → grad-vector-of-partials, L29 (“The gradient is the vector of partial derivatives, one per input…”).
- Opening L17 (“A house-price model might add a base price to a…”) → grad-vector-of-partials, L37 (“Imagine f(x,y)=x^2+2y^2 as the height above each point (x,y) .…”).
- Recap L7, partial-derivatives. For f(u,v)=uv the partial derivatives are v and u. Each derivative holds the other argument fixed. [Prerequisite lesson](../../../content/lessons/partial-derivatives.yaml).
- Recap L9, vectors. Length of (3,4) is 5. Coordinatewise addition combines corresponding entries, so (3,4)+(1,−1)=(4,3). [Prerequisite lesson](../../../content/lessons/vectors.yaml).
- Recap L11, dot-product. (1,2)·(3,4)=11. Doubling one vector doubles the dot product. Dividing by both nonzero lengths removes this scale dependence. [Prerequisite lesson](../../../content/lessons/dot-product.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| grad-vector-of-partials | L23 → L43, L24 → L29, L25 → L29 | L55, The ring joins points at height 4.25. From P at (1.5, 1), a grey… (visible labels include P = (1.5,1), ring: height 4.25, y) |
| grad-points-uphill | L74 → L80, L75 → L108, L76 → L110 | L83, At P=(1.5,1), the blue arrow represents the gradient (3,4). The… (visible labels include P, u = (1,0), y) |
| grad-steepest-descent | L157 → L205, L158 → L178, L159 → L190, L160 → L200 | L169, The ring joins points at height 4.25 and passes through P=(1.5,1).… (visible labels include uphill: slope 5, P, y) |
