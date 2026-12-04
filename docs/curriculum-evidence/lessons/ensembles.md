# Ensembles

[James et al., ch. 8, classification trees, OOB estimation, forests and boosting](https://hastie.su.domains/ISLR2/Slides/Ch8_Tree_Based_Methods.pdf)

| Passage and checked fields | Verification |
|---|---|
| ens-bagging — tldr L21, explain L25, How a tree makes a prediction L26, A new sample for each tree L32, figure/accessible description L39, Combine the predictions L53, worked L63, See which features helped the trees fit L71, Python L77 | With independent bootstrap draws with replacement, averaging predictions 4,7,10 gives 7. A split-based importance measures training improvement and depends on the fitted trees. |
| ens-oob — tldr L96, explain L100, Find trees trained without a row L101, figure/accessible description L108, Turn the predictions into an error estimate L121, How often is a row left out? L125, worked L132 | For n draws a row’s omission probability is (1−1/n)^n, tending to 1/e. For A only trees 2 and 3 are eligible in the example. |
| ens-forest — tldr L159, explain L163, Draw features at each split L164, What changes with the candidate count? L170, Choosing how many to draw L182, worked L185, figure/accessible description L189 | Feature candidates are redrawn at each split. If every feature is eligible the selection mechanism reduces to ordinary bagged trees with the same training settings. |
| ens-boosting — tldr L213, explain L217, Measure what the model still misses L218, Add a fraction of the correction L228, figure/accessible description L241, Control how much the model learns L251, worked L254, Python L270 | Squared-error boosting fits residuals. Starting at zero, two half-rate updates raise the illustrated prediction to 3 then 4.5; residuals are 5 then 3.5, as executed. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
