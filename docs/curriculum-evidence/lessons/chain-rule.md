# Chain rule

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| cr-rates-multiply — tldr L20, explain L24, A nudge passing through two steps L25, figure/accessible description L34, The chain rule L57, How the second rate changes the answer L69, worked L77 | Rates 3 and 2 multiply. A .1 input change gives .6 output change in these linear stages. |
| cr-nested-formulas — tldr L110, explain L114, Splitting a formula into two steps L115, figure/accessible description L126, The rule for a formula inside a formula L152, The outer rate depends on x L161, worked L176 | At x=1, u=3x+1=4, so the derivative of u² is 2u×3=24. A finite change also has a quadratic term. |
| cr-two-routes — tldr L205, explain L209, One input, two routes L210, figure/accessible description L220, Multiply along each route, then add L253, Routes that add up or cancel L267, worked L280 | For (2x)(x+3), derivatives along the two paths at x=1 are 2×4 and 1×2, summing to 10, equal to differentiating 2x²+6x. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L307 | cr-rates-multiply | An inner rate 3 and outer rate 2 produce total rate 6. |
| Bullet 2, L308 | cr-nested-formulas | For (3x+1)² at x=1 the outer slope is evaluated at 4, giving 2×4×3=24. |
| Bullet 3, L309 | cr-two-routes | Differentiating (2x)(x+3) at x=1 by the two routes gives 8+2=10. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/chain-rule.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. If z=wx and L=z² then dL/dw=(2z)x. On two paths contributing to the same output the two partial derivatives add.

- Opening L13 (“The chain rule tells us how to find a…”) → cr-rates-multiply, L27 (“The chain rule multiplies the rates of the steps in a…”).
- Opening L15 (“A prediction of house price might multiply the…”) → cr-rates-multiply, L94 (“Suppose a house sold for 190 thousand pounds and has 100 square…”).
- Recap L7, derivatives. For f(x)=x² the difference quotient is 2x+h and tends to 2x. The local change is 2xh plus the second-order remainder h². [Prerequisite lesson](../../../content/lessons/derivatives.yaml).
- Recap L9, partial-derivatives. For f(u,v)=uv the partial derivatives are v and u. Each derivative holds the other argument fixed. [Prerequisite lesson](../../../content/lessons/partial-derivatives.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| cr-rates-multiply | L21 → L27, L22 → L86, L23 → L27 | L34, Three number lines for x, u and y on the same scale. An orange nudge… (visible labels include x, moves 0.3, each tick is 0.1, the…) |
| cr-nested-formulas | L111 → L117, L112 → L179, L113 → L158 | L126, The value x equals 1 passes through two boxes. The inner step u… (visible labels include x = 1, inner step, nudge x by 0.01, and y…) |
| cr-two-routes | L206 → L212, L207 → L255, L208 → L255 | L220, A diagram at x equals 1. A blue route goes from x to u equals 2x with… (visible labels include x, f = uv = 8, green route, through v:…) |
