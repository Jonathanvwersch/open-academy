# Debugging training

[Goodfellow et al., §11.5](https://www.deeplearningbook.org/contents/guidelines.html) covers numerical gradient checks and small-dataset fitting.

| Passage and checked fields | Verification |
|---|---|
| dbt-loss-curves — tldr L29, explain L34, Compare runs on the same requests L35, figure/accessible description L42, How far the prediction is from 4 L45, Levelling off is not always a bug L88, worked L93 | At w=0 the four-target loss is 21; gradient −8 gives w=2, loss 9 at .25 or w=10, loss 41 at 1.25. The minimum 5 is attained at the target mean 4. |
| dbt-tiny-batch — tldr L124, explain L129, Make a test with a known answer L130, Training on the two requests again and again L140, figure/accessible description L153, figure/accessible description L157, What passing does not show L164, worked L169 | Loss at w=2.6,b=0 is .1 from residuals −.4,+.2. Weight slope is zero but bias slope is −.2. A frozen bias can cause this plateau; a tiny batch cannot by itself identify all bugs. |
| dbt-grad-check — tldr L204, explain L208, A falling loss can hide a mistake L209, figure/accessible description L225, Compare the code with two nudges L228, Limitations L244, worked L247, Python L269 | At w=1 the analytic/numeric weight derivative is −12; dropping input x gives −6 and relative difference .5 under the stated max-denominator rule. Ran the code and got all three values. |
| dbt-symptoms — tldr L294, explain L299, Start with checks that cost little L300, Too big a step, or the wrong direction? L313, figure/accessible description L338, worked L340 | The loss trajectory is 5+16m²ᵏ. Halving the descent rate to .625 gives m=−.25 and losses 6,5.0625; incorrectly adding the gradient at .125 gives m=1.25 and losses 30,44.0625. A rising curve alone is ambiguous. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L375 | dbt-loss-curves | Scoring the same full training set each epoch removes fluctuations caused solely by evaluating different minibatches. |
| Bullet 2, L376 | dbt-tiny-batch | A sufficiently expressive model can memorize a tiny correct batch. Succeeding checks basic optimization on that data only. |
| Bullet 3, L377 | dbt-grad-check | With the other parameters fixed, divide the difference in perturbed losses by 2ε and avoid nondifferentiable points. |
| Bullet 4, L378 | dbt-symptoms | A widening validation gap can support an overfitting diagnosis; the distinction from a bug requires inspecting the controls and actual examples. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/debugging-training.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A tiny-batch fitting check can isolate implementation or capacity problems. A single noisy minibatch step increasing total loss does not on its own establish a bug.

- Opening L22 (“Debugging a training run means finding out why…”) → dbt-symptoms, L365 (“The original identical losses did not identify the cause, but…”).
- Opening L24 (“Bad settings, such as a learning rate that is…”) → dbt-grad-check, L246 (“Large disagreements call for inspection. Close to zero, compare…”).
- Recap L9, sgd-minibatch. A batch of two gradients +4 and −2 averages to +1. Updating with its negative direction differs from following either single-example gradient. [Prerequisite lesson](../../../content/lessons/sgd-minibatch.yaml).
- Recap L13, overfitting. A rule that memorizes sample-specific noise can reduce empirical training loss without lowering the expected loss of a new independent observation. [Prerequisite lesson](../../../content/lessons/overfitting.yaml).
- Recap L16, pytorch-basics. A linear forward pass applies one shared affine map per sample. Autodiff fills parameter gradients, and an optimizer update reads them. [Prerequisite lesson](../../../content/lessons/pytorch-basics.yaml).
- Recap L18, regularization. Training dropout masks units stochastically. Standard inverted dropout divides surviving activations by the keep probability and evaluation uses the unmasked activations. [Prerequisite lesson](../../../content/lessons/regularization.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| dbt-loss-curves | L30 → L39, L31 → L104, L32 → L39, L33 → L104 | L42, Full-batch loss for four requests to a web service. Green rate 0.25… (visible labels include Loss, 3, — w never changes (bug)) |
| dbt-tiny-batch | L125 → L132, L126 → L160, L127 → L166, L128 → L166 | L153, Two-example loss over updates 0 to 20. Both runs fall from 17. The… (visible labels include Loss, 10, — b never updated); L157, Magnified two-example loss from update 4 to 20, with loss axis 0 to… (visible labels include Loss, 12, — b never updated) |
| dbt-grad-check | L205 → L220, L206 → L252, L207 → L263 | L225, Loss (2w minus 5) squared near w equals 1. The blue curve passes… (visible labels include Loss, 1, — buggy slope −6) |
| dbt-symptoms | L295 → L302, L296 → L304, L297 → L307, L298 → L335 | L338, After halving each learning rate, correct subtraction with rate 0.625… (visible labels include Loss, 0, — flipped, rate 0.125) |
