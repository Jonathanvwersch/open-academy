# Experimental design

[Goodfellow et al., §5.3](https://www.deeplearningbook.org/contents/ml.html) and [Goodfellow et al., §§11.2–11.4](https://www.deeplearningbook.org/contents/guidelines.html) describe validation selection, baselines and controlled development.

| Passage and checked fields | Verification |
|---|---|
| ed-baseline — tldr L19, explain L24, A score needs something to compare with L25, Two baselines L33, figure/accessible description L41, worked L61 | Training mean 200 gives toy validation MSE 900 from errors ±30. On the full example validation set, error goes 500→400: a 100 absolute, 20% relative improvement against the size-only baseline. |
| ed-one-change — tldr L89, explain L94, Several changes at once L95, Keep everything else the same L109, Tune on validation, test once L119, worked L124 | 550−400=150 includes different optimization/tuning opportunities. Matching the budget reduces baseline error to 500, yielding a 100-point matched gap and a 50-point settings change. |
| ed-ablation — tldr L150, explain L155, Which part helps? L156, Remove one part at a time L160, figure/accessible description L176, worked L197 | Removing bedrooms, age, distance separately raises example errors by 35,5,20. This is conditional evidence about retrained variants under the chosen procedure; interactions preclude adding the three losses as independent effects. |
| ed-seeds — tldr L228, explain L233, The same run, a different score L234, Compare averages and variation L240, figure/accessible description L251, worked L292 | Seed means 400,405,435 and ranges 20,40,30. Paired age differences +5,−5,+15 include a sign change; bedrooms +35,+30,+40 always increase error. A small matched sample cannot establish universal ranking. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L331 | ed-baseline | Scoring both candidates on the same examples makes validation errors comparable. A previously best model is one possible baseline. |
| Bullet 2, L332 | ed-one-change | Varying both the architecture and tuning budget would confound their effects. The final test is reserved after selection. |
| Bullet 3, L333 | ed-ablation | If removal raises error from .10 to .14, the ablation difference is +.04 under the stated convention. |
| Bullet 4, L334 | ed-seeds | Pairing runs by seed permits within-seed subtraction and exposes variable signs. Reproducibility also depends on the implementation. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/experimental-design.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Training paired settings with the same split and matched random seeds isolates the specified change better than changing both data and model. Run-to-run variation still matters.

- Opening L11 (“Experimental design is how we plan the training…”) → ed-ablation, L198 (“Let's design the ablation of model N and read its results.”).
- Opening L13 (“It's useful because a single score can mislead.…”) → ed-one-change, L121 (“As in the training and evaluation splits lesson, validation…”).
- Recap L7, train-test-split. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split. [Prerequisite lesson](../../../content/lessons/train-test-split.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ed-baseline | L20 → L29, L21 → L35, L22 → L37, L23 → L70 | L41, Validation errors of three house-price models on the same validation… (visible labels include mean baseline, 500, validation error) |
| ed-one-change | L90 → L127, L91 → L111, L92 → L137, L93 → L113 | No embedded SVG |
| ed-ablation | L151 → L158, L152 → L167, L153 → L164, L154 → L162 | L176, Ablation of model N, whose full validation error is 400. Removing… (visible labels include full model N: validation…, +5, rise in validation error) |
| ed-seeds | L229 → L236, L230 → L236, L231 → L242, L232 → L236 | L251, Validation errors over three seeds. Each model lists seeds 1, 2 and 3… (visible labels include full model N, 380, validation error (dot =…) |
