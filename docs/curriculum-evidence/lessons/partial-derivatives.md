# Partial derivatives

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| pd-hold-fixed — tldr L18, explain L22, A function with two inputs L23, Walking with only x changing L31, figure/accessible description L38, The definition L78, Slopes at different points L86, worked L97 | Holding y=1 in x²+2y² gives x²+2 with slope 3 at x=1.5. |
| pd-compute — tldr L126, explain L131, Inputs that are multiplied together L132, figure/accessible description L144, Treat the other inputs as constants L166, How common terms behave L173, worked L185 | For area xy at (3,2), an x increase h adds 2h and a y increase h adds 3h. |
| pd-many-inputs — tldr L213, explain L217, A model with two adjustable numbers L218, figure/accessible description L228, Which inputs training can change L279, worked L294 | For (wx+b−7)² with x=2,w=b=1 the two parameter slopes are −16 and −8. The fixed example and target are held constant. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
