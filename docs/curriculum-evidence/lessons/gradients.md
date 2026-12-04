# Gradients

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| grad-vector-of-partials — tldr L22, explain L26, One vector for all the slopes L27, Picture the slopes on a bowl L35, worked L40, figure/accessible description L55 | At (1.5,1) the partials of x²+2y² yield (3,4), and the contour through the point has height 4.25. |
| grad-points-uphill — tldr L73, explain L77, Walk along x first L78, figure/accessible description L83, Find the slope from a short walk L86, See how the slope changes with direction L106, Estimate a small change L116, worked L125 | Dotting (3,4) with (.06,.08) gives an estimated .5 rise. Actual rise .5164 differs by the quadratic remainder. |
| grad-steepest-descent — tldr L156, explain L161, Compare walks of equal length L162, figure/accessible description L169, The angle between our direction and the gradient L172, What if every starting slope is zero? L188, Where does the downhill arrow lead? L194, worked L199 | Over unit directions, Cauchy–Schwarz bounds slope by ±5. At a zero gradient all first-order directional derivatives vanish, which alone does not establish a minimum. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
