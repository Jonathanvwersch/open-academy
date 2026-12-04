# Debugging training

[Goodfellow et al., §11.5](https://www.deeplearningbook.org/contents/guidelines.html) covers numerical gradient checks and small-dataset fitting.

| Passage and checked fields | Verification |
|---|---|
| dbt-loss-curves — tldr L29, explain L34, Compare runs on the same requests L35, figure/accessible description L42, How far the prediction is from 4 L45, Levelling off is not always a bug L88, worked L93 | At w=0 the four-target loss is 21; gradient −8 gives w=2, loss 9 at .25 or w=10, loss 41 at 1.25. The minimum 5 is attained at the target mean 4. |
| dbt-tiny-batch — tldr L124, explain L129, Make a test with a known answer L130, Training on the two requests again and again L140, figure/accessible description L153, figure/accessible description L157, What passing does not show L164, worked L169 | Loss at w=2.6,b=0 is .1 from residuals −.4,+.2. Weight slope is zero but bias slope is −.2. A frozen bias can cause this plateau; a tiny batch cannot by itself identify all bugs. |
| dbt-grad-check — tldr L204, explain L208, A falling loss can hide a mistake L209, figure/accessible description L225, Compare the code with two nudges L228, Limitations L244, worked L247, Python L269 | At w=1 the analytic/numeric weight derivative is −12; dropping input x gives −6 and relative difference .5 under the stated max-denominator rule. Ran the code and got all three values. |
| dbt-symptoms — tldr L294, explain L299, Start with checks that cost little L300, Too big a step, or the wrong direction? L313, figure/accessible description L338, worked L340 | The loss trajectory is 5+16m²ᵏ. Halving the descent rate to .625 gives m=−.25 and losses 6,5.0625; incorrectly adding the gradient at .125 gives m=1.25 and losses 30,44.0625. A rising curve alone is ambiguous. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
