# Chain rule

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| cr-rates-multiply — tldr L20, explain L24, A nudge passing through two steps L25, figure/accessible description L34, The chain rule L57, How the second rate changes the answer L69, worked L77 | Rates 3 and 2 multiply. A .1 input change gives .6 output change in these linear stages. |
| cr-nested-formulas — tldr L110, explain L114, Splitting a formula into two steps L115, figure/accessible description L126, The rule for a formula inside a formula L152, The outer rate depends on x L161, worked L176 | At x=1, u=3x+1=4, so the derivative of u² is 2u×3=24. A finite change also has a quadratic term. |
| cr-two-routes — tldr L205, explain L209, One input, two routes L210, figure/accessible description L220, Multiply along each route, then add L253, Routes that add up or cancel L267, worked L280 | For (2x)(x+3), derivatives along the two paths at x=1 are 2×4 and 1×2, summing to 10, equal to differentiating 2x²+6x. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
