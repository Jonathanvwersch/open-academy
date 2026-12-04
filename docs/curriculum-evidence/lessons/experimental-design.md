# Experimental design

[Goodfellow et al., §5.3](https://www.deeplearningbook.org/contents/ml.html) and [Goodfellow et al., §§11.2–11.4](https://www.deeplearningbook.org/contents/guidelines.html) describe validation selection, baselines and controlled development.

| Passage and checked fields | Verification |
|---|---|
| ed-baseline — tldr L19, explain L24, A score needs something to compare with L25, Two baselines L33, figure/accessible description L41, worked L61 | Training mean 200 gives toy validation MSE 900 from errors ±30. On the full example validation set, error goes 500→400: a 100 absolute, 20% relative improvement against the size-only baseline. |
| ed-one-change — tldr L89, explain L94, Several changes at once L95, Keep everything else the same L109, Tune on validation, test once L119, worked L124 | 550−400=150 includes different optimization/tuning opportunities. Matching the budget reduces baseline error to 500, yielding a 100-point matched gap and a 50-point settings change. |
| ed-ablation — tldr L150, explain L155, Which part helps? L156, Remove one part at a time L160, figure/accessible description L176, worked L197 | Removing bedrooms, age, distance separately raises example errors by 35,5,20. This is conditional evidence about retrained variants under the chosen procedure; interactions preclude adding the three losses as independent effects. |
| ed-seeds — tldr L228, explain L233, The same run, a different score L234, Compare averages and variation L240, figure/accessible description L251, worked L292 | Seed means 400,405,435 and ranges 20,40,30. Paired age differences +5,−5,+15 include a sign change; bedrooms +35,+30,+40 always increase error. A small matched sample cannot establish universal ranking. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
