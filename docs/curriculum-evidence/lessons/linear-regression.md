# Linear regression

[James et al., ch. 3, least squares and multiple regression](https://hastie.su.domains/ISLR2/Slides/Ch3_Linear_Regression.pdf)

| Passage and checked fields | Verification |
|---|---|
| lr-add-contributions — tldr L25, explain L29, Pricing one house L30, figure/accessible description L46, The model in symbols L63, Why the bias is there L73, worked L81 | 3×100+10×2+50=370. The intercept is the prediction at an all-zero input, which may lie outside the observed range. |
| lr-interpret-weights — tldr L107, explain L112, Changing one feature at a time L113, figure/accessible description L131, What each number means L172, Comparing weights L178, Limitations L187, worked L190 | Holding beds fixed, another 10 square metres adds 30 units. Holding area fixed, another bed adds 10. Coefficients depend on feature units. |
| lr-batch-predictions — tldr L220, explain L224, Many houses in one matrix L225, figure/accessible description L240, One formula for all the houses L285, Storing the bias as a weight L293, worked L296 | The three row predictions are 370,320,420. A ones column with coefficient 50 gives the same result as a shared bias. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
