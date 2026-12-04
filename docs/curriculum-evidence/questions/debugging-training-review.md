# Answer-field review for debugging-training

The field paths below are relative to each exercise ID in `content/exercises/debugging-training.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](debugging-training-blind.md).

- `lab-image-classifier-dropout` · `rubric[cause,fix,check,recording], exemplar, solution` — Dropout remains stochastic in training mode despite no-grad; switch to eval, repeat identical data/weights and check losses. Four rubric fields and both model responses cover the intervention.
- `dx-dl-5` · `fix_options, solution` — buggy_line=5 consumes cleared gradients before line 6 computes them. Resetting again or changing lr cannot supply the current batch's gradient.
- `dbt-curve-basics` · `options[a,b,c], solution` — Snapshots before and after the same step isolate parameter changes. Loss differences across splits need not reflect any update.
- `dbt-floor-why` · `options[a,b,c], solution` — Constant optimum at 4 has residual MSE (9+1+1+9)/4=5. The rate does not determine this floor.
- `dbt-update-template` · `params, answer_expr, tolerance, solution, common_wrong` — Differentiating (w−4)²+5 gives 2(w−4), so seed descent yields 5.6. Excluding w=4 prevents the flipped-sign distractor from matching.
- `dbt-rising` · `options[a,b,c], solution` — Same-start smaller rate tests overshooting. Reordering a full batch leaves its average unchanged; persistent rise is a clue for more checks.
- `dbt-slow` · `options[a,b,c], solution` — Small steps can cause smooth slow progress. Raising the rate at the same start isolates that hypothesis.
- `dbt-noise` · `options[a,b,c], solution` — Full-data trend compares the same examples; varying minibatches can produce noisy increases despite progress, without proving derivative accuracy.
- `dbt-floor-template` · `params, answer_expr, tolerance, solution, common_wrong` — Midpoint residuals ±(b−a)/2 give 2.25 at seed. Replaced generic feedback for full-gap squared with this derivation.
- `dbt-tiny-basics` · `options[a,b,c], solution` — A known achievable fit tests the implemented pipeline. Success does not individually verify every slope.
- `dbt-tiny-why` · `options[a,b,c], solution` — At w=2.6 residuals −.4 and .2 cancel in dw=−.4+2(.2) while db=−.2 remains unused.
- `dbt-tiny-update` · `params, answer_expr, tolerance, solution, common_wrong` — Gradient at zero gives −y1−2y2. Replaced generic solution and wrong feedback with this input-weighted derivative; seed step 1.3.
- `dbt-tiny-loss` · `params, answer_expr, tolerance, solution, common_wrong` — Predictions 2 and 4 give errors −1,−1 and MSE 1. Replaced generic sum-versus-mean feedback. Exact-fit constraint keeps the wrong sum distinct.
- `dbt-tiny-flat` · `options[a,b,c], solution` — Frozen b with nonzero db explains stall. w=2,b=1 fits both; scaling zero dw cannot move w.
- `dbt-tiny-drone` · `options[a,b,c], solution` — Eight fixed known-fit examples isolate testing updates; model capacity is already sufficient, and full evaluation introduces other causes.
- `dbt-tiny-generalise` · `options[a,b,c], solution` — Tiny training fit supplies no held-out performance evidence; a wrongly scaled derivative may still reduce loss.
- `dbt-check-basics` · `options[a,b,c], solution` — Compare the partial derivative of one parameter with a fixed-point numerical estimate, holding other coordinates fixed.
- `dbt-check-why` · `options[a,b,c], solution` — The two probes at ±h span 2h independently of the loss or batch count.
- `dbt-slope-template` · `params, answer_expr, tolerance, solution, common_wrong` — 2(wx−y)x gives −12 for seed. Wrong expression omits x, with nonunit inputs and nonzero residual across the domain.
- `dbt-numerical` · `answer, tolerance, common_wrong, solution` — (8.8804−9.1204)/.02=−12. Dividing by h returns −24.
- `dbt-relative-template` · `params, answer_expr, tolerance, solution, common_wrong` — 8/12 rounds to .667 within keyed tolerance. Omitting scaling gives 8.
- `dbt-falling-trap` · `options[a,b,c], solution` — Added positive nonunit input and nonzero error so a missing factor always changes size. At x=1 or zero residual a correct numerical check could miss this error.
- `dbt-check-cost` · `options[a,b,c], solution` — Two evaluations of each separate coordinate yield two million. Simultaneous changes yield a direction, not individual partials.
- `dbt-bias-debug` · `fix_options, solution` — buggy_line=4: bias derivative is 2e, while weight derivative requires x. Changing the sign of descent would create another bug.
- `dbt-check-dropout` · `options[a,b,c], solution` — Evaluation mode removes dropout randomness from both nudges. Code derivative must use eval mode with recording on.
- `dbt-symptom-basics` · `options[a,b,c], solution` — Split curves suggest overfitting. Revised b feedback because changing predictions do not imply every parameter has changed.
- `dbt-halve-why` · `options[a,b,c], solution` — Worked half-rates .625 descending and .125 ascending produce multipliers −.25 and 1.25. Only the first shrinks the gap.
- `dbt-flipped-template` · `params, answer_expr, tolerance, solution, common_wrong` — 1+.1×2(1−4)=.4 for the buggy addition. Replaced generic wrong feedback to identify the mistakenly applied descent subtraction.
- `dbt-nan` · `options[a,b,c], solution` — Smaller rate at same start isolates unstable steps. A wider representation may postpone overflow without repairing divergence.
- `dbt-check-order` · `options[a,b,c], solution` — Known-fit batch then suspicious-slope checks reduce ambiguity before full-run tuning. Falling loss cannot certify exact gradients.
- `dbt-arm` · `options[a,b,c], solution` — Selecting minimum validation loss retains the best measured generalization checkpoint while investigating overfit.
- `dbt-assign-debug` · `fix_options, solution` — buggy_line=4 stores unused w_new. Reassigning w supplies new values next iteration, whereas changing sign or rate does not.
- `dbt-explain-diagnosis` · `rubric[curve,tiny,updates,slope], exemplar, solution` — Rubric separately requires curve interpretation, known-fit trial, parameter-change inspection and numerical comparison. Exemplar supplies each.
- `dbt-recall-curves-say` · `rubric[point0,point1], exemplar` — A loss curve tracks loss through training and a plateau can indicate an achievable minimum, even a positive one.
- `dbt-recall-curves-contrast` · `options[a,b,c], solution` — A gap multiplier below −1 flips sign and grows in magnitude, unlike a fixed prediction or an undersized descending step.
- `dbt-recall-curves-formula` · `answer, variables, solution` — Subtract 2η(w−4) then 4 from w to get (1−2η)(w−4).
- `dbt-recall-tiny-say` · `rubric[point0,point1], exemplar` — Repeat the same small known-fit batch with suitable updates to approach zero loss.
- `dbt-recall-tiny-contrast` · `options[a,b,c], solution` — Comparing both w and b before/after the step isolates frozen parameters. Different examples would change the target.
- `dbt-recall-tiny-formula` · `answer, variables, solution` — Explicitly average the squared signed errors: (e1²+e2²)/2.
- `dbt-recall-grad-say` · `rubric[point0,point1], exemplar` — Center the two nudges on one parameter, freeze all else and compare the quotient with the code derivative.
- `dbt-recall-grad-contrast` · `options[a,b,c], solution` — Smooth deterministic disagreement with suitable h points to slope code, even when fit is achievable.
- `dbt-recall-grad-formula` · `answer, variables, solution` — abs(a−n)/max(abs(a),abs(n)); sampled nonzero n keeps denominator positive.
- `dbt-recall-symptoms-say` · `rubric[rate,sign], exemplar` — Smaller positive rate tests oversized steps. Inspect descent sign if rise persists.
- `dbt-recall-symptoms-contrast` · `options[a,b,c], solution` — Very slow decrease can be probed by raising rate. Growth or deteriorating validation supports different interventions.
- `dbt-recall-symptoms-formula` · `answer, variables, solution` — Adding 2η(w−4) yields new gap (1+2η)(w−4).
- `dbt-epoch-loss-logging` · `options[a,b,c], solution` — Freeze one end-of-epoch snapshot and evaluate all examples. First/last/minimum batch fluctuates with the subset.
- `dbt-relative-check-code` · `answer, variables, common_wrong, solution` — Absolute maximum magnitude handles negative slopes; using signed maximum can give negative ratios and using a sum changes normalization.

Independent correction checks. For a squared-error example with x=2 and residual 3, ∂L/∂w=2·3·2=12, while the bug drops x and returns 6. Both signs are positive, so sufficiently small descent steps can both decrease loss. At x=1 or zero residual the discrepancy disappears; the new dbt-falling-trap conditions exclude those cases. For two mean-squared residuals at inputs 1 and 2, the weight slope from zero is −(y₁+2y₂), yielding the cited 0.1(y₁+2y₂) step. The repaired hints distinguish the factor from the second input, averaging the loss, and the buggy additive update. A flat or changing loss by itself cannot identify a frozen parameter; reading its before/after values tests that explanation.
