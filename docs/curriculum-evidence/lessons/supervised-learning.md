# Supervised learning

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| sl-inputs-targets — tldr L19, explain L23, A rule for pricing houses L24, figure/accessible description L40, The parts, in general L69, worked L78 | Input 100 and observed target 370 stay fixed. Settings A and B give predictions 350 and 380. |
| sl-measuring-error — tldr L102, explain L106, How wrong is one guess? L107, Squaring each error L122, figure/accessible description L127, worked L159 | The three signed residuals 10,−20,10 sum to zero, whereas their squares total 600. |
| sl-training-loss — tldr L189, explain L193, One score for a whole dataset L194, Trying different values of b L207, figure/accessible description L220, The training formula L247, worked L262 | MSE 200 is minimal since both the residual sum and input-weighted residual sum are zero. Changing parameters adds a nonnegative average square. |
| sl-new-data-targets — tldr L314, explain L317, Scoring houses the model hasn't seen L318, figure/accessible description L325, Numbers or categories L350, worked L355 | Held-out residuals −10,+20 give MSE 250. The continuous price and binary above-asking target call for different outputs. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
