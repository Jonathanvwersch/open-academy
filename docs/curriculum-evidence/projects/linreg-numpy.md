# Linear regression lab

The following checks use the supplied generator, validation split and reference implementation. The source locators are in `content/projects/linreg-numpy.yaml`, `labs/linreg-numpy/verify.py` and `labs/linreg-numpy/_solution/linreg.py`.

| Project field | Derivation or implementation evidence |
| --- | --- |
| t-predict, t-grad, t-mse | For the design matrix X, response y and residual e=Xw+b−y, the average squared residual is eᵀe/n. Differentiating gives 2Xᵀe/n and 2Σe/n. Repeating every example doubles numerator and denominator. This invariance only covers duplication. An altered sample can change the curvature and suitable learning rate. Replaced the broader claim about independence from dataset size. |
| t-grad and acceptance finite-difference row | The original verifier used centered finite differences for the two weights but an analytic mean residual for the bias. It therefore could pass a bias gradient based on a different function than the submitted MSE or predictor. The revised verifier additionally perturbs the bias by ±10⁻⁶ and differences the resulting loss. Relative tolerance 10⁻⁵ and absolute tolerance 10⁻⁷ apply to all three coordinates. The reference passes; perturbing only its bias gradient by +0.001 or −0.001 fails the gradient check. |
| t-fit, t-lr | The reference starts at zero and saves copies before updating. With `data()`, split (.2,91) and 150 steps, the centered-loss curvature matrix for the augmented design Z=[X,1] is 2ZᵀZ/n. Its largest eigenvalue gives the quadratic stability limit 2/λmax ≈ 0.6708694. From initial loss 4.1313750, the last recorded losses for rates .01, .1 and 1 were .3865851, .2559774 and 3.47615×10⁸⁷. The comparison is specific to this design and objective. |
| t-split, acceptance metrics and thresholds | Generator uses independent additive Gaussian noise with standard deviation .5. The true rule's expected squared prediction error is .5²=.25; finite samples can go lower. On the 20% validation split the true rule scores .2341912 and the fitted reference scores .2328660. This directly contradicts a literal validation floor. Weight error .0329027 passes the .10 limit, and validation MSE passes .30. All eight reference checks passed. |

The setup procedure, plotting deliverable, grader coverage for seeded splits, project links and reflection exercises require separate review. Independent recheck of the changes is tracked alongside the audit.

## Independent verifier and literacy recheck, 2026-12-04

An independent reviewer implemented MSE directly as the mean square of Xw+b−y and computed each symmetric finite difference with step 10⁻⁶ on the verifier's 16-example slice. The three derivative estimates in weight, weight, bias order were −1.2204068125, 2.6327951406 and −0.7017369175. The reference passed all eight checks.

Six temporary mutated implementations independently changed one analytic derivative at a time. For each of the three coordinates, adding 0.9 × (10⁻⁷ + 10⁻⁵ × |finite difference|) passed the gradient check, while adding 1.1 × that quantity failed. These executions distinguish correct componentwise absolute-plus-relative tolerance on the bias as well as both weights.

Tripling every row left the loss at 4.0227043825 and the weight derivatives at −1.22040681 and 2.63279514; the bias derivatives before and after repetition differed by less than 2×10⁻¹⁶. For the generating rule, the residual is zero-mean noise with standard deviation 0.5, so its expected squared value is 0.25. Its realized MSE on the fixed validation split was 0.2341912416, illustrating why the expectation is not a pointwise floor.

For t-split the former verifier repeated the same call with the same seed. A split implementation ignoring the seed or hard-coding 20% could pass. After adding split membership comparison at seeds 91 and 92 and validation size checks at .20 and .25 on 1,200 unique examples, the reference passes and both defective implementations fail. The original checks for exact reproduction, preserved label pairing and disjointness remain active.

## Independent project and README coverage recheck, 2026-12-04

Reviewed the objective and background, task titles and instructions (t-predict, t-mse, t-grad, t-fit, t-split, t-plot, t-lr), 4 acceptance statements, tests, metrics and extensions alongside the method and fixture evidence above. In a temporary lab copy, ran setup twice around a learner edit and confirmed its preservation. The root verifier ran the reference implementation and returned exactly the 8 declared passing test IDs. Measured metrics: val_mse=0.232866, weight_error=0.0329027. All configured thresholds were met on this run.

The plot and learning-rate trial ask the learner to inspect histories. The extensions compare stochastic optimization, shrinkage and a direct least-squares solution; they are prompts for additional experiments. The 3 reflection IDs resolve to the project reflection exercises.
