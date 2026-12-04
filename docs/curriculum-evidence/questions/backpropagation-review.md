# Answer-field review for backpropagation

The field paths below are relative to each exercise ID in `content/exercises/backpropagation.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](backpropagation-blind.md).

- `bp-why-backprop-basics` · `options[a,b,c], solution` — Reverse chain rule computes loss partials without undoing activations or applying an optimizer update.
- `bp-reuse-reason` · `options[a,b,c], solution` — Shared upstream adjoint 6 is common to w and b, whose local multipliers 2 and 1 give distinct parameter slopes 12 and 6.
- `bp-reuse-local` · `answer, tolerance, solution` — 6×2=12.
- `bp-reuse-template` · `answer_expr, tolerance, params, solution` — Across grid loss=(aw+1)² has derivative 2(aw+1)a. Revised wording to distinguish the loss derivative with respect to prediction from the prediction’s own slope for w.
- `bp-reuse-branch` · `options[a,b,c], solution` — Reusing downstream adjoint avoids recalculation, but local factors still differ by parameter.
- `bp-reuse-robot` · `answer, tolerance, solution` — z=5, dL/dz=10, dz/dv=1, giving 10.
- `bp-by-hand-basics` · `options[a,b,c], solution` — One reverse edge multiplies upstream slope by local partial, not by the operation value or via addition.
- `bp-hand-reason` · `options[a,b,c], solution` — Saved preactivation 2 selects positive ReLU branch; its derivative is 1, independent of positive magnitude.
- `bp-hand-partial` · `answer, tolerance, solution` — At −2 the derivative is zero, so 6×0=0.
- `bp-hand-template` · `answer_expr, tolerance, params, solution` — For x=1…3, w=1 implies positive ReLU and yhat=3x. Derivative with respect to w is 2(3x−t)3x, including zero residuals.
- `bp-hand-split` · `answer, tolerance, solution` — Separate uses add signed terms: 6+(−2)=4.
- `bp-hand-robot` · `answer, tolerance, solution` — Prediction 4 vs target 3 yields loss derivative 2; multiply by 2,1,2 to reach 8.
- `bp-arrays-basics` · `options[a,b,c], solution` — Loss scaling included once leaves a sum across independent uses, without multiplying rows or discarding all but the last.
- `bp-array-reason` · `options[a,b,c], solution` — Entrywise XᵀG sums the input-weighted loss slopes. A transpose neither averages nor drops the inputs.
- `bp-array-bias` · `answer, tolerance, solution` — Bias enters both predictions with coefficient 1, producing 2+4=6.
- `bp-array-template` · `answer_expr, tolerance, params, solution` — g+2q sums local input times arriving loss gradient on both examples across all draws.
- `bp-array-shape` · `options[a,b,c], solution` — 3×4 times 4×2 contracts examples and yields 3×2. GᵀX transposes the desired shape.
- `bp-array-robot` · `answer, tolerance, solution` — 2×(−1)+3×2=4, with normalization already present.
- `bp-checking-basics` · `options[a,b,c], solution` — Gradient check approximates loss derivative by perturbing one parameter; the parameter itself and prediction error lack chain factors.
- `bp-check-reason` · `options[a,b,c], solution` — Upper and lower w differ by .2 when ε=.1, independent of loss shape.
- `bp-check-gap` · `answer, tolerance, common_wrong, solution` — 2.40/.20=12. Wrong 24 divides by the one-sided nudge.
- `bp-check-template` · `answer_expr, tolerance, params, solution` — Difference of (2w+1±.2)² divided by .2 is 4(2w+1), exact at every sampled w.
- `bp-check-scaling` · `options[a,b,c], solution` — Extra division by four maps 8 to 2. Sign flip would produce −8, ordinary sum gives 8.
- `bp-check-robot` · `answer, tolerance, solution` — L(1.1)−L(.9)=2.40 over .2 gives 12, matching analytic 6(3w−1).
- `bp-check-1` · `answer, tolerance, hints, solution` — Positive preactivation 4 gives h=4 and loss derivative 2(12−4)=16, yielding 64 for w2.
- `bp-faded-1` · `answer, tolerance, common_wrong, hints, solution` — −8×3×1×1=−24. Reversing sign or stopping at prediction's adjoint yields diagnosed alternatives.
- `dx-dl-4` · `answer, tolerance, common_wrong, solution` — −8×(−1)×1×2=16. Sign error −16 and stopping at hidden adjoint 8 differ.
- `bp-review-why-cache` · `options[a,b,c,d], solution` — Forward intermediates determine multiplication derivatives and ReLU masks. Parameter history, gradient array size and immediate deletion of inputs do not explain the extra retention.
- `bp-explain` · `rubric[reuse,batch,check], exemplar` — All criteria and exemplar address reverse local multiplication, shared-path aggregation including one mean scaling, and two-sided perturbation with data and others fixed.
- `lab-nn-gradient-check-eps` · `options[a,b,c,d], solution` — Large perturbation spans curvature and tiny perturbation risks subtractive cancellation. Neither changes the data count or the underlying derivative.
- `lab-nn-zero-initialization` · `rubric[inactive-relu,symmetry], exemplar` — Removed the optional output-bias grading criterion, which was outside the hidden-unit question. Zero scores and ReLU(0)=0, with derivative zero by convention, imply no loss slope passes through them.
- `bp-recall-reuse-say` · `rubric[goal,reuse], exemplar` — Both parameter-gradient goal and reuse of the shared prediction adjoint appear in exemplar.
- `bp-recall-reuse-contrast` · `options[a,b,c], solution` — Shared quantity is ∂L/∂ŷ. The prediction's own local derivatives differ between parameters.
- `bp-recall-reuse-formula` · `answer, variables, solution` — ∂L/∂b=2(wx+b−y)×1, including zero residual.
- `bp-recall-relu-say` · `rubric[positive,blocked], exemplar` — Exemplar distinguishes positive unit slope from zero/negative mask and explicitly follows the stipulated convention at zero.
- `bp-recall-relu-contrast` · `options[a,b,c], solution` — Two independent path contributions add algebraically. Multiplication applies to consecutive local derivatives and averaging would change the scale.
- `bp-recall-relu-formula` · `answer, variables, solution` — ∂L/∂w2=2(w2 h−y)h throughout the domain, including zero hidden output.
- `bp-recall-batch-say` · `rubric[one,sum], exemplar` — Clarified prompt names scalar affine predictor wx+b; input times prediction slope is specific to that local parameterization. Sum over samples and exemplar match.
- `bp-recall-batch-contrast` · `options[a,b,c], solution` — G differentiates the mean already, so summing gives the desired gradient; multiplying/dividing by batch size changes the reduction.
- `bp-recall-batch-formula` · `accept, regex, solution` — Column sums aggregate all examples independently for each neuron, equivalently summing rows as vectors. Accepted code spellings use axis/dim zero.
- `bp-recall-check-say` · `rubric[measure,compare], exemplar` — Exemplar includes one varied parameter, symmetric perturbations, loss difference divided by 2ε, and comparison at the current weight.
- `bp-recall-check-contrast` · `options[a,b,c], solution` — Agreement locally supports this weight and point; it establishes neither all coordinates nor all settings.
- `bp-recall-check-formula` · `answer, variables, solution` — (Lp−Lm)/(2eps) with positive eps is the symmetric secant.
- `bp-backward-add-slopes` · `answer, tolerance, solution` — 8+(−3)=5.
- `bp-relu-backward-mask` · `options[a,b,c], solution` — Mask [0,1] selects from upstream [7,−2] to give [0,−2], preserving the negative derivative at an active neuron.
- `bp-weight-slope-product` · `options[a,b,c], solution` — For Z=XW, ∂L/∂W=XᵀG. GᵀX transposes it and XGᵀ contracts features rather than examples even when conformable.
- `bp-check-isolate-bias` · `options[a,b,c], solution` — Both parameters moving tests a directional derivative, including both if signed differently. Hold w fixed and vary only b.
- `bp-steering-prediction-unchanged` · `options[a,b,c], solution` — Backward alone produces gradients; deterministic prediction on unchanged parameters/input therefore matches the original.
- `bp-valve-relu-path` · `answer, tolerance, solution` — Only path to this weight passes through negative-score ReLU, forcing product zero even with nonzero upstream 5.
- `bp-thermostat-shared-bias` · `answer, tolerance, solution` — Errors −2,3,−2 yield shared bias derivative (2/3)(−1)=−2/3. Tolerance accepts requested four-place −.6667.
- `bp-pump-check-reuse` · `options[a,b,c], solution` — One earlier weight at prior settings does not check the suspect coordinate now. Repeat numeric test for present state and coordinate.
- `bp-camera-check-corner` · `options[a,b,c], solution` — Because initial score is strictly positive and the path is continuous here, sufficiently small perturbations remain on the same ReLU branch. Growing ε or swapping examples tests a different neighbourhood/loss.

Independent correction check. In bp-reuse-template, when prediction is aw+1 and target zero, the slope with respect to prediction is 2(aw+1); multiplying by a yields the weight slope. bp-recall-batch-say now specifies the affine model, making the factor x in each example’s weight gradient justified. For the zero-initialization reflection, identical hidden units can keep identical gradients; explaining their symmetry need not discuss an unrelated output bias update.
