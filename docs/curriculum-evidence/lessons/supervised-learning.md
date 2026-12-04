# Supervised learning

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| sl-inputs-targets — tldr L19, explain L23, A rule for pricing houses L24, figure/accessible description L40, The parts, in general L69, worked L78 | Input 100 and observed target 370 stay fixed. Settings A and B give predictions 350 and 380. |
| sl-measuring-error — tldr L102, explain L106, How wrong is one guess? L107, Squaring each error L122, figure/accessible description L127, worked L159 | The three signed residuals 10,−20,10 sum to zero, whereas their squares total 600. |
| sl-training-loss — tldr L189, explain L193, One score for a whole dataset L194, Trying different values of b L207, figure/accessible description L220, The training formula L247, worked L262 | MSE 200 is minimal since both the residual sum and input-weighted residual sum are zero. Changing parameters adds a nonnegative average square. |
| sl-new-data-targets — tldr L314, explain L317, Scoring houses the model hasn't seen L318, figure/accessible description L325, Numbers or categories L350, worked L355 | Held-out residuals −10,+20 give MSE 250. The continuous price and binary above-asking target call for different outputs. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L384 | sl-inputs-targets | The same 100 m² input gives different predictions under different weights while the observed sale target remains fixed. |
| Bullet 2, L385 | sl-measuring-error | The residuals 10,−20,10 sum to zero but their squares total 600, preserving error magnitude. |
| Bullet 3, L386 | sl-training-loss | At the illustrated least-squares setting, any parameter perturbation adds a nonnegative squared term to average loss. |
| Bullet 4, L387 | sl-new-data-targets | Numeric sale prices support regression and above-asking labels support classification. Held-out MSE 250 evaluates different sales from training MSE 200. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/supervised-learning.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A labeled pair (x,y) supplies the target against which the model prediction is scored. New examples need no target for inference.

- Opening L11 (“Supervised learning fits a model to examples…”) → sl-inputs-targets, L71 (“Supervised learning fits a model to a dataset of input-target…”).
- Opening L13 (“Why do we need to spell this out? To turn "make…”) → sl-inputs-targets, L37 (“In the diagram, size x goes in on the left and the prediction…”).
- Recap L7, what-is-ml. Learning a house-price line from labeled sales changes its prediction rule using examples. A hand-coded price formula with no fitted quantities does not perform this fitting. [Prerequisite lesson](../../../content/lessons/what-is-ml.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| sl-inputs-targets | L20 → L28, L21 → L26, L22 → L67 | L40, The input, a 100 square metre house, goes into a model with… (visible labels include input x, (training may change…, compare) |
| sl-measuring-error | L103 → L111, L104 → L158, L105 → L156 | L127, The curve squared error equals error squared, for errors from minus… (visible labels include houses 1 and 3: +10 → 100, 0, squared error) |
| sl-training-loss | L190 → L283, L191 → L198, L192 → L281 | L220, Average squared error against b with w fixed at 3: 600 at b equals… (visible labels include 600, 40, average squared error) |
| sl-new-data-targets | L315 → L320, L316 → L352 | L325, Five past sales split into three training sales, used to choose w and… (visible labels include training sales: choose w…, held back: only scored, how it does on new houses) |
