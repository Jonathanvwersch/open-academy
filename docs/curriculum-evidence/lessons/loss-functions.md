# Loss functions

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| loss-measure-misses — tldr L23, explain L28, Errors that cancel L29, Two ways to stop the cancelling L35, figure/accessible description L40, The two formulas L71, worked L82 | For 3,3,−6, signed mean is 0, MAE is 4, MSE is 18. |
| loss-large-errors — tldr L122, explain L126, Score one error in two ways L127, figure/accessible description L134, How fast each cost changes L165, worked L176 | At −6 squared error has value 36 and slope −12. Absolute error has value 6 and slope −1, and is nondifferentiable at zero. |
| loss-constant-choice — tldr L209, explain L213, The simplest possible model L214, Two curves with different lowest points L218, figure/accessible description L223, The mean and the median L281, Choosing between them L287, worked L290 | For 1,2,6 squared errors total 14 at the mean 3. Absolute errors total 5 at the median 2. These minimizers follow by a quadratic expansion and a signed-count argument. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
