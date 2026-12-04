# Derivatives

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| der-speed-at-instant — tldr L16, explain L20, Average speed over one second L21, figure/accessible description L34, Shrinking the stretch L58, The definition L70, Estimating with the slope L80, worked L87 | For t² the forward difference quotient at 3 is 6+h. Taking h=1 gives average 7, and taking the limit gives instantaneous 6. |
| der-power-rule — tldr L114, explain L119, A pattern in the slopes L120, figure/accessible description L125, The power rule L146, Numbers in front, sums and constants L155, worked L177, Finding a top or bottom L191 | Differentiating x² gives slopes −2,0,2 and 4 at −1,0,1 and 2. Stationarity alone does not classify extrema. |
| der-exp-log — tldr L221, explain L226, When the input is the power L227, The slope of e to the x L231, figure/accessible description L236, Logarithms undo exponentials L267, worked L277, Logarithm rules and changing base L291 | The slope of exp equals its height, and the slope of ln x is 1/x for x>0. At 4 the latter is .25. |
| der-product-quotient —  | Expanding (u+du)(v+dv) leaves two first-order strips and a second-order corner. For v nonzero, differentiating u/v gives (u′v−uv′)/v². |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L402 | der-speed-at-instant | For a², replacing a by a+h gives a secant slope 2a+h, tending to 2a. |
| Bullet 2, L403 | der-power-rule | The polynomial power rule extends through zero for positive integer powers after simplification, and differentiating a constant gives zero. |
| Bullet 3, L404 | der-exp-log | Exp and log are inverses. Differentiating exp(ln x)=x yields (ln x)′=1/x on x>0. |
| Bullet 4, L405 | der-product-quotient | Expanding a perturbed product gives two first-order terms. Applying that rule to (u/v)v=u gives the quotient rule when v≠0. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/derivatives.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For f(x)=x² the difference quotient is 2x+h and tends to 2x. The local change is 2xh plus the second-order remainder h².

- Opening L8 (“A derivative is a function's slope at one…”) → der-product-quotient, L331 (“We can add derivatives when two functions are added. But how do…”).
- Opening L10 (“Comparing two outputs gives an average rate of…”) → der-speed-at-instant, L31 (“On the graph, that's the slope of the orange line joining the…”).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| der-speed-at-instant | L17 → L23, L18 → L23, L19 → L68 | L34, The curve d equals t squared, the distance in metres a car has driven… (visible labels include t = 3, d = 9, 1, distance d (m)) |
| der-power-rule | L115 → L144, L116 → L167, L117 → L163, L118 → L193 | L125, The curve y equals x squared with blue tangent lines at x equals… (visible labels include x = −1: slope −2, x = 2: slope 4, y = x²) |
| der-exp-log | L222 → L229, L223 → L271, L224 → L306, L225 → L306 | L236, Left, the curve e to the x with blue tangents at x equals 0, where… (visible labels include y = eˣ, y = ln x, x) |
| der-product-quotient | L325 → L331, L326 → L383, L327 → L362 | L338, A rectangle u wide and v tall grows a little. It gains a green strip… (visible labels include area u · v, Δv, grey corner: Δu · Δv…) |
