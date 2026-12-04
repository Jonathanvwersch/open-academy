# Partial derivatives

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| pd-hold-fixed — tldr L18, explain L22, A function with two inputs L23, Walking with only x changing L31, figure/accessible description L38, The definition L78, Slopes at different points L86, worked L97 | Holding y=1 in x²+2y² gives x²+2 with slope 3 at x=1.5. |
| pd-compute — tldr L126, explain L131, Inputs that are multiplied together L132, figure/accessible description L144, Treat the other inputs as constants L166, How common terms behave L173, worked L185 | For area xy at (3,2), an x increase h adds 2h and a y increase h adds 3h. |
| pd-many-inputs — tldr L213, explain L217, A model with two adjustable numbers L218, figure/accessible description L228, Which inputs training can change L279, worked L294 | For (wx+b−7)² with x=2,w=b=1 the two parameter slopes are −16 and −8. The fixed example and target are held constant. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L322 | pd-hold-fixed | The x-partial is the derivative of the one-dimensional slice obtained with y fixed. |
| Bullet 2, L323 | pd-hold-fixed | Differentiation of x²+2y² gives (2x,4y)=(3,4) at (1.5,1). |
| Bullet 3, L324 | pd-compute | Differentiating xy with respect to x treats y as a coefficient; differentiating y² with respect to x gives zero. |
| Bullet 4, L325 | pd-many-inputs | With e=wx+b−y, the two slopes are 2ex and 2e. Input and target are fixed observed values for this parameter derivative. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/partial-derivatives.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For f(u,v)=uv the partial derivatives are v and u. Each derivative holds the other argument fixed.

- Opening L11 (“A partial derivative is the slope of a function…”) → pd-hold-fixed, L80 (“The partial derivative of a function with respect to one of its…”).
- Opening L13 (“Why do we need them? The derivative handles a…”) → pd-many-inputs, L220 (“A model is a formula that makes predictions. Training adjusts…”).
- Recap L7, derivatives. For f(x)=x² the difference quotient is 2x+h and tends to 2x. The local change is 2xh plus the second-order remainder h². [Prerequisite lesson](../../../content/lessons/derivatives.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pd-hold-fixed | L19 → L96, L20 → L80, L21 → L98 | L38, Left: a map of the inputs x and y, with the point P at (1.5, 1) and… (visible labels include 1, 2, the height along the…) |
| pd-compute | L127 → L168, L128 → L184, L129 → L184, L130 → L171 | L144, Two copies of a rectangle 3 wide and 2 tall, with area 6. Left: an… (visible labels include widen: x moves, y stays 2, raise: y moves, x stays 3, added 3h) |
| pd-many-inputs | L214 → L224, L215 → L220, L216 → L300 | L228, Left: area against price. The grey line is the model prediction w x… (visible labels include the house and the model, price, w) |
