# Ensembles

[James et al., ch. 8, classification trees, OOB estimation, forests and boosting](https://hastie.su.domains/ISLR2/Slides/Ch8_Tree_Based_Methods.pdf)

| Passage and checked fields | Verification |
|---|---|
| ens-bagging — tldr L21, explain L25, How a tree makes a prediction L26, A new sample for each tree L32, figure/accessible description L39, Combine the predictions L53, worked L63, See which features helped the trees fit L71, Python L77 | With independent bootstrap draws with replacement, averaging predictions 4,7,10 gives 7. A split-based importance measures training improvement and depends on the fitted trees. |
| ens-oob — tldr L96, explain L100, Find trees trained without a row L101, figure/accessible description L108, Turn the predictions into an error estimate L121, How often is a row left out? L125, worked L132 | For n draws a row’s omission probability is (1−1/n)^n, tending to 1/e. For A only trees 2 and 3 are eligible in the example. |
| ens-forest — tldr L159, explain L163, Draw features at each split L164, What changes with the candidate count? L170, Choosing how many to draw L182, worked L185, figure/accessible description L189 | Feature candidates are redrawn at each split. If every feature is eligible the selection mechanism reduces to ordinary bagged trees with the same training settings. |
| ens-boosting — tldr L213, explain L217, Measure what the model still misses L218, Add a fraction of the correction L228, figure/accessible description L241, Control how much the model learns L251, worked L254, Python L270 | Squared-error boosting fits residuals. Starting at zero, two half-rate updates raise the illustrated prediction to 3 then 4.5; residuals are 5 then 3.5, as executed. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L290 | ens-bagging | The bootstrap may repeat rows. The three predictions 4,7,10 average to 7; split importance measures training-criterion reduction. |
| Bullet 2, L291 | ens-oob | A row drawn zero times is eligible for that tree’s OOB prediction. For n draws its exclusion chance is (1−1/n)^n. |
| Bullet 3, L292 | ens-forest | Redrawing features at each split can change the fitted trees even on similar bootstraps. Correlation reduction depends on the data. |
| Bullet 4, L293 | ens-boosting | With shrinkage .5, residual means 6 then 3 produce predictions 3 then 4.5. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/ensembles.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Two equally noisy predictors with uncorrelated errors have half the individual error variance when averaged. Perfectly correlated errors gain no variance reduction.

- Opening L13 (“A tree ensemble makes a prediction by combining…”) → ens-bagging, L64 (“Let's predict the time for a new software build. We trained…”).
- Opening L15 (“Changing one training row can change a tree's…”) → ens-bagging, L36 (“Bagging , short for bootstrap aggregation, fits one model per…”).
- Recap L7, decision-trees. A fixed split partitions rows by its feature test. A leaf predicting the mean minimizes within-leaf squared error. [Prerequisite lesson](../../../content/lessons/decision-trees.yaml).
- Recap L9, bias-variance. Across retrained predictors f, E[(f−y*)²]=(E[f]−y*)²+Var(f) for fixed y*. Target noise contributes separately under the stated independence assumptions. [Prerequisite lesson](../../../content/lessons/bias-variance.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ens-bagging | L22 → L34, L23 → L64, L24 → L61 | L39, Two independent bootstrap samples from the same logs: A, A, C trains… (visible labels include Training logs A, B, C, Sample B, C, C, Fit tree 2) |
| ens-oob | L97 → L103, L98 → L142, L99 → L123 | L108, Tree 1 trained on A and is excluded. Trees 2 and 3 omitted A and both… (visible labels include Tree 1, Omitted A, Out-of-bag prediction…) |
| ens-forest | L160 → L168, L161 → L166, L162 → L168 | L189, The first draw gives reuse and files, and the tree splits on reuse.… (visible labels include First draw: reuse, files, Yes, Next draw: queue, tests) |
| ens-boosting | L214 → L220, L215 → L220, L216 → L261 | L241, Work out residuals from the current predictions, fit a tree to those… (visible labels include Work out the residuals, Fit a tree to the…, Add the scaled correction) |
