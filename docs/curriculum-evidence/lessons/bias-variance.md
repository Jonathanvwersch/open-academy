# Bias variance

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| bv-error-parts — tldr L20, explain L24, Bias and spread across training sets L25, Add the three sources of test error L37, Why the three parts add up L45, Compare fits across training sets L68, figure/accessible description L73, worked L83 | For equilikely predictions 6 and 10 and true mean 10, squared bias 4 plus variance 4 plus independent noise variance 1 yields expected squared test error 9. |
| bv-flexibility-choice — tldr L112, explain L116, What a curve can capture L117, figure/accessible description L124, Balance squared bias and prediction variance L139, Compare fits on held-out pages L143, worked L148 | At fixed x, different training sets give different fitted functions. In the toy straight case bias² 9, prediction variance 1 and noise 1 total 11. Comparing predictive error entails all three. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L176 | bv-error-parts | Predictions 6 and 10 average to 8, two below the target mean; their variance is 4. |
| Bullet 2, L177 | bv-error-parts | Squaring the residual and taking expectations cancels centered cross terms under the fresh-noise assumption. The example yields 4+4+1=9. |
| Bullet 3, L178 | bv-flexibility-choice | Added flexibility can increase sensitivity to sample choice. The comparison is empirical; the decomposition imposes no monotonic change in either component. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/bias-variance.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Across retrained predictors f, E[(f−y*)²]=(E[f]−y*)²+Var(f) for fixed y*. Target noise contributes separately under the stated independence assumptions.

- Opening L13 (“The bias–variance trade-off is the tension…”) → bv-flexibility-choice, L137 (“This is the bias–variance trade-off . Extra flexibility can…”).
- Opening L15 (“We'll use these effects to explain why one…”) → bv-flexibility-choice, L141 (“At the same page size, the straight and flexible models predict…”).
- Recap L7, overfitting. A rule that memorizes sample-specific noise can reduce empirical training loss without lowering the expected loss of a new independent observation. [Prerequisite lesson](../../../content/lessons/overfitting.yaml).
- Recap L9, descriptive-statistics. For 1,2,3 the sample mean is 2, centered squared sum is 2 and sample SD is 1. Under independent equal-variance sampling, mean standard error scales as 1/√n. [Prerequisite lesson](../../../content/lessons/descriptive-statistics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| bv-error-parts | L21 → L29, L22 → L92, L23 → L41 | L73, Load time in milliseconds. The equally likely predictions are 6 and… (visible labels include Mean prediction, 8, Load time (milliseconds)) |
| bv-flexibility-choice | L113 → L121, L114 → L137, L115 → L147 | L124, Load time versus page size. Each panel shows one model fitted on two… (visible labels include Load time on the…, Page size, Fitted model) |
