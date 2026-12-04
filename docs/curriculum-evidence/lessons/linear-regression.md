# Linear regression

[James et al., ch. 3, least squares and multiple regression](https://hastie.su.domains/ISLR2/Slides/Ch3_Linear_Regression.pdf)

| Passage and checked fields | Verification |
|---|---|
| lr-add-contributions — tldr L25, explain L29, Pricing one house L30, figure/accessible description L46, The model in symbols L63, Why the bias is there L73, worked L81 | 3×100+10×2+50=370. The intercept is the prediction at an all-zero input, which may lie outside the observed range. |
| lr-interpret-weights — tldr L107, explain L112, Changing one feature at a time L113, figure/accessible description L131, What each number means L172, Comparing weights L178, Limitations L187, worked L190 | Holding beds fixed, another 10 square metres adds 30 units. Holding area fixed, another bed adds 10. Coefficients depend on feature units. |
| lr-batch-predictions — tldr L220, explain L224, Many houses in one matrix L225, figure/accessible description L240, One formula for all the houses L285, Storing the bias as a weight L293, worked L296 | The three row predictions are 370,320,420. A ones column with coefficient 50 gives the same result as a shared bias. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L321 | lr-add-contributions | The three contributions 300+20+50 produce 370; the intercept is added once. |
| Bullet 2, L322 | lr-interpret-weights | Holding all other coordinates fixed, increasing xⱼ by one adds wⱼ. Rescaling xⱼ changes the numerical coefficient. |
| Bullet 3, L323 | lr-interpret-weights | The increment wⱼΔxⱼ is independent of the starting value in this additive linear model. |
| Bullet 4, L324 | lr-batch-predictions | A ones column produces the same repeated bias in Xw as explicitly adding b to each row. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/linear-regression.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For w=(2,−1), x=(3,4), b=1, prediction is 3. Writing many x as rows applies this same coefficient vector to every row.

- Opening L15 (“A linear regression model predicts a numerical…”) → lr-add-contributions, L65 (“A linear regression model predicts a numerical quantity as a dot…”).
- Opening L17 (“It's often the first model people try, because…”) → lr-interpret-weights, L174 (“A weight multiplies its feature. Raising that feature by one…”).
- Opening L19 (“We can put each house's measurements in a row…”) → lr-add-contributions, L32 (“Let's start with one house. We know its area, 100 m², and its…”).
- Recap L7, supervised-learning. A labeled pair (x,y) supplies the target against which the model prediction is scored. New examples need no target for inference. [Prerequisite lesson](../../../content/lessons/supervised-learning.yaml).
- Recap L9, dot-product. (1,2)·(3,4)=11. Doubling one vector doubles the dot product. Dividing by both nonzero lengths removes this scale dependence. [Prerequisite lesson](../../../content/lessons/dot-product.yaml).
- Recap L11, matrices. An m×n matrix acts on n components to produce m row dot products. Multiplying a batch by a weight matrix reuses its columns for all examples. [Prerequisite lesson](../../../content/lessons/matrices.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| lr-add-contributions | L26 → L69, L27 → L40, L28 → L32 | L46, A bar for the house with area 100 square metres and 2 bedrooms, built… (visible labels include area: 3 × 100 = 300, predicted price = 300 +…, 370) |
| lr-interpret-weights | L108 → L202, L109 → L176, L110 → L180, L111 → L189 | L131, Predicted price against area, drawn as two parallel straight lines,… (visible labels include 90, predicted price (£…, 400) |
| lr-batch-predictions | L221 → L229, L222 → L291, L223 → L305 | L240, The matrix X has one house per row: (100, 2), (80, 3) and (120, 1),… (visible labels include X (one house per row), +, one price per row) |
