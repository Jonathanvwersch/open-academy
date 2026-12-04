# Overfitting

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| ovf-flexibility — tldr L17, explain L22, Three shapes for predicting prices L23, figure/accessible description L32, Why an exact training fit can fail L62, Measure how far predicted prices are from real prices L68, worked L71 | The wiggly interpolant hits the training points. At the held-out pair its reported mean absolute error (120.60+64.60)/2=92.60. Changing one sale displaces the flexible fit. |
| ovf-error-gap — tldr L132, explain L137, Compare mistakes on training and validation houses L138, figure/accessible description L149, Measure how much worse validation predictions are L175, worked L182, Limitations of judging from only a few houses L200 | Training/validation pairs (60,62) and (6,38) yield gaps 2 and 32. A larger gap can coexist with lower validation error. |
| ovf-learning-curves — tldr L216, explain L220, Watch predictions change during training L221, Compare with the straight line L229, figure/accessible description L234, Save the useful model before predictions get worse L273, Try a change that addresses the failure L277, worked L282 | Epochs 0,5,10 give validation errors 52,16,31. The epoch-5 checkpoint beats the final one even though training error continued to decrease. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
