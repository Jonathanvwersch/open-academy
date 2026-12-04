# Normal equations

[James et al., ch. 3, least squares and multiple regression](https://hastie.su.domains/ISLR2/Slides/Ch3_Linear_Regression.pdf)

| Passage and checked fields | Verification |
|---|---|
| ne-stack-predictions — tldr L24, explain L28, One row for each example L29, How far the predictions miss L35, Gaps in a latency prediction L45, figure/accessible description L52, worked L71 | For θ=(2,1) the predictions (1,2,3) give residual (0,−3,0), hence half SSE 4.5. |
| ne-zero-loss-slopes — tldr L97, explain L101, What changing one parameter does L102, One equation per parameter L110, Why zero slopes give a minimum L126, worked L133 | Xᵀr=(−3,0). At a normal-equation solution, changing θ by d changes half SSE by half the squared norm of Xd. |
| ne-solve-and-check — tldr L155, explain L159, Build and solve the equations L160, When the best fit is unique L170, worked L186 | The design Gram matrix is diag(3,2) and RHS (9,2). The solution (3,1) gives half SSE 3. Full column rank gives uniqueness. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
