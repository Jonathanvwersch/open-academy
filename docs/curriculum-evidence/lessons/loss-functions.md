# Loss functions

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| loss-measure-misses — tldr L23, explain L28, Errors that cancel L29, Two ways to stop the cancelling L35, figure/accessible description L40, The two formulas L71, worked L82 | For 3,3,−6, signed mean is 0, MAE is 4, MSE is 18. |
| loss-large-errors — tldr L122, explain L126, Score one error in two ways L127, figure/accessible description L134, How fast each cost changes L165, worked L176 | At −6 squared error has value 36 and slope −12. Absolute error has value 6 and slope −1, and is nondifferentiable at zero. |
| loss-constant-choice — tldr L209, explain L213, The simplest possible model L214, Two curves with different lowest points L218, figure/accessible description L223, The mean and the median L281, Choosing between them L287, worked L290 | For 1,2,6 squared errors total 14 at the mean 3. Absolute errors total 5 at the median 2. These minimizers follow by a quadratic expansion and a signed-count argument. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L339 | loss-measure-misses | A loss assigns a scalar training score to predictions and known targets; fitting then adjusts model parameters. |
| Bullet 2, L340 | loss-measure-misses | Increasing one absolute miss strictly increases both averages with all other misses fixed. Both vanish only when every residual is zero. |
| Bullet 3, L341 | loss-large-errors | At 3, absolute and squared penalties are 3 and 9; at 6 they become 6 and 36. The quadratic slope magnitude doubles. |
| Bullet 4, L342 | loss-constant-choice | Data 1,2,6 have mean 3 and median 2, minimizing squared and absolute error respectively. An extreme value can move outward without crossing the median. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/loss-functions.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Residuals +2 and −2 average to zero, while MAE and MSE are 2 and 4. The chosen training loss controls how examples contribute.

- Opening L13 (“A loss function takes a model's predictions and…”) → loss-measure-misses, L31 (“A loss function takes predictions and targets and returns one…”).
- Opening L15 (“Two losses measure the size of each miss in…”) → loss-measure-misses, L81 (“Each term in these two losses is nonnegative and is zero only…”).
- Opening L17 (“Think of a model that must predict the same…”) → loss-large-errors, L129 (“In the last table, four sets of errors had an MAE of 4 but an…”).
- Recap L7, supervised-learning. A labeled pair (x,y) supplies the target against which the model prediction is scored. New examples need no target for inference. [Prerequisite lesson](../../../content/lessons/supervised-learning.yaml).
- Recap L9, derivatives. For f(x)=x² the difference quotient is 2x+h and tends to 2x. The local change is 2xh plus the second-order remainder h². [Prerequisite lesson](../../../content/lessons/derivatives.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| loss-measure-misses | L24 → L31, L25 → L37, L26 → L73, L27 → L81 | L40, Three errors drawn as grey arrows starting at zero: plus 3, plus 3… (visible labels include −6, error 1: +3, average square: (9 + 9 +…) |
| loss-large-errors | L123 → L185, L124 → L185, L125 → L185 | L134, The cost of one error e, drawn to the same scale. The blue… (visible labels include −6, 36, slope −12, orange: slope at e = −6) |
| loss-constant-choice | L210 → L216, L211 → L283, L212 → L321 | L223, For the values 1, 2 and 6, the total squared error of a constant… (visible labels include total squared error, total absolute error, black dots: the values…) |
