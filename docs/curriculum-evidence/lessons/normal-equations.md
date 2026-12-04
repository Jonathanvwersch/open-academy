# Normal equations

[James et al., ch. 3, least squares and multiple regression](https://hastie.su.domains/ISLR2/Slides/Ch3_Linear_Regression.pdf)

| Passage and checked fields | Verification |
|---|---|
| ne-stack-predictions — tldr L24, explain L28, One row for each example L29, How far the predictions miss L35, Gaps in a latency prediction L45, figure/accessible description L52, worked L71 | For θ=(2,1) the predictions (1,2,3) give residual (0,−3,0), hence half SSE 4.5. |
| ne-zero-loss-slopes — tldr L97, explain L101, What changing one parameter does L102, One equation per parameter L110, Why zero slopes give a minimum L126, worked L133 | Xᵀr=(−3,0). At a normal-equation solution, changing θ by d changes half SSE by half the squared norm of Xd. |
| ne-solve-and-check — tldr L155, explain L159, Build and solve the equations L160, When the best fit is unique L170, worked L186 | The design Gram matrix is diag(3,2) and RHS (9,2). The solution (3,1) gives half SSE 3. Full column rank gives uniqueness. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L218 | ne-stack-predictions | A bias coefficient multiplied by a ones column adds the same intercept to every row prediction. |
| Bullet 2, L219 | ne-stack-predictions | The trial residual vector (0,−3,0) gives one-half SSE 4.5. |
| Bullet 3, L220 | ne-zero-loss-slopes | At Xᵀr=0 the linear change term vanishes for every parameter perturbation, leaving only nonnegative squared change. |
| Bullet 4, L221 | ne-solve-and-check | Full column rank makes the Gram matrix invertible. Oppositely shifting coefficients on duplicate columns leaves predictions unchanged. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/normal-equations.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Differentiating ‖Xw−y‖² gives 2Xᵀ(Xw−y). Each stationary point is a global minimum. Full column rank guarantees a unique coefficient vector.

- Opening L17 (“The normal equations are a system of linear…”) → ne-solve-and-check, L172 (“At a solution, the change in loss is half the sum of squared…”).
- Opening L19 (“Change one weight and many predictions move at…”) → ne-zero-loss-slopes, L128 (“Let \theta_ (theta star) be a solution of the normal equations.…”).
- Recap L7, linear-regression. For w=(2,−1), x=(3,4), b=1, prediction is 3. Writing many x as rows applies this same coefficient vector to every row. [Prerequisite lesson](../../../content/lessons/linear-regression.yaml).
- Recap L9, inverses-linear-systems. For invertible A, multiplying Ax=b by A⁻¹ gives the unique x. Applying A again verifies the solution. [Prerequisite lesson](../../../content/lessons/inverses-linear-systems.yaml).
- Recap L11, gradients. For f(x,y)=x²+2y² the gradient (2x,4y) collects slopes with the other input fixed. Unit u has directional slope u·∇f. [Prerequisite lesson](../../../content/lessons/gradients.yaml).
- Recap L13, supervised-learning. A labeled pair (x,y) supplies the target against which the model prediction is scored. New examples need no target for inference. [Prerequisite lesson](../../../content/lessons/supervised-learning.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ne-stack-predictions | L25 → L37, L26 → L31, L27 → L49 | L52, Latency versus request size relative to 2 kB. Green targets at inputs… (visible labels include Latency (ms), 0, Targets) |
| ne-zero-loss-slopes | L98 → L144, L99 → L136, L100 → L124 | No embedded SVG |
| ne-solve-and-check | L156 → L189, L157 → L168, L158 → L172 | No embedded SVG |
