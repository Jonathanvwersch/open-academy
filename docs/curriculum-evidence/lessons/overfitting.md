# Overfitting

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| ovf-flexibility — tldr L17, explain L22, Three shapes for predicting prices L23, figure/accessible description L32, Why an exact training fit can fail L62, Measure how far predicted prices are from real prices L68, worked L71 | The wiggly interpolant hits the training points. At the held-out pair its reported mean absolute error (120.60+64.60)/2=92.60. Changing one sale displaces the flexible fit. |
| ovf-error-gap — tldr L132, explain L137, Compare mistakes on training and validation houses L138, figure/accessible description L149, Measure how much worse validation predictions are L175, worked L182, Limitations of judging from only a few houses L200 | Training/validation pairs (60,62) and (6,38) yield gaps 2 and 32. A larger gap can coexist with lower validation error. |
| ovf-learning-curves — tldr L216, explain L220, Watch predictions change during training L221, Compare with the straight line L229, figure/accessible description L234, Save the useful model before predictions get worse L273, Try a change that addresses the failure L277, worked L282 | Epochs 0,5,10 give validation errors 52,16,31. The epoch-5 checkpoint beats the final one even though training error continued to decrease. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L310 | ovf-flexibility | A straight fit can miss the common shape and an interpolating curve can track sample noise. Replacing one training sale shifts the latter markedly. |
| Bullet 2, L311 | ovf-error-gap | High errors on both sets or a widening gap are diagnostic clues, not unique identifications of the cause. |
| Bullet 3, L312 | ovf-error-gap | A gap of two can correspond to training/validation errors 60/62. A small gap alone says little about the level. |
| Bullet 4, L313 | ovf-learning-curves | Choosing epoch five by validation leaves the final test unused for that choice. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/overfitting.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A rule that memorizes sample-specific noise can reduce empirical training loss without lowering the expected loss of a new independent observation.

- Opening L10 (“Overfitting means copying the training…”) → ovf-flexibility, L66 (“Underfitting means missing useful patterns even in training…”).
- Opening L12 (“We'll use a model that predicts a house's price…”) → ovf-learning-curves, L223 (“The finished fits showed that following training prices too…”).
- Recap L6, train-test-split. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split. [Prerequisite lesson](../../../content/lessons/train-test-split.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ovf-flexibility | L18 → L27, L19 → L66, L20 → L99, L21 → L25 | L32, Six blue training houses and two green validation houses at sizes 87… (visible labels include Price ( 1000s), 180, — The wiggly curve) |
| ovf-error-gap | L133 → L142, L134 → L143, L135 → L177, L136 → L181 | L149, Picking six training houses could give us five of the same houses and… (visible labels include Price ( 1000s), 180, - - Refit) |
| ovf-learning-curves | L217 → L225, L218 → L227, L219 → L295 | L234, Two house-price models trained in repeated passes over epochs 0… (visible labels include Overfitting after epoch 5, Underfitting stays high, — Validation) |
