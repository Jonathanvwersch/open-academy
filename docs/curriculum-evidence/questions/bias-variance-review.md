# Answer-field review for bias-variance

The field paths below are relative to each exercise ID in `content/exercises/bias-variance.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](bias-variance-blind.md).

- `bv-centre-and-target` · `options[a,b,c], solution` — Subtract conditional target mean from expected prediction. Single-fit error and within-fit deviations each omit one needed average.
- `bv-why-prediction-centre` · `options[a,b,c], solution` — Halfway from 6 to 10 is 8. The target mean is 10 and the test noise is irrelevant to prediction spread.
- `bv-repeated-fit-template` · `params, answer_expr, tolerance, common_wrong, solution` — Symmetric offsets ±d have variance d², target offset b contributes b². All eight admissible tuples give positive noise and nonzero d, so each diagnosed omission differs from the key.
- `bv-same-average` · `answer, tolerance, solution` — 9−0=9 from ±3 deviations. Repaired solution to attribute equal noise variances to the shared target, and equal squared biases to the equal prediction means.
- `bv-noise-floor` · `options[a,b,c], solution` — Positive noise variance survives even though the mean noise and prediction variance vanish.
- `bv-api-forecast` · `answer, tolerance, solution` — Averaging 7 and 11 gives 9, prediction variance 4 and bias² 1, so the residual variance is 5.
- `bv-flexibility-effect` · `options[a,b,c], solution` — Typical, explicitly qualified tendencies have opposite signs. Options b and c change the direction of at least one component.
- `bv-why-smooth-curve` · `options[a,b,c], solution` — At shared noise, −5+3=−2; neither reduced prediction variance nor reduced noise can explain this.
- `bv-new-variance-template` · `params, answer_expr, tolerance, common_wrong, solution` — Across all eight parameter triples b>r>0, so v+b−r differs from both the opposite sign v+b+r and the increment alone b−r.
- `bv-validation-choice` · `options[line,smooth,sharp], solution` — Averaging two validation squares per model gives 18.5,16,20. Training rank and one validation case each give misleading comparisons.
- `bv-noise-change` · `options[a,b,c], solution` — Both errors fall by identical additive noise reductions, so neither direction of gap change is supported.
- `bv-flexibility-reversal` · `answer, tolerance, solution` — Second-minus-first is 3−(−2)=5 in squared milliseconds.
- `bv-review-spread-and-shift` · `options[a,b,c], solution` — Constant underprediction gives negative bias and no refitting spread. Neither positive nor zero bias matches.
- `bv-review-vanishing-benefit` · `options[a,b,c], solution` — Initial bias²=0 leaves no bias reduction to offset the strictly positive variance increment.
- `bv-review-signed-bias` · `answer, tolerance, solution` — (11+13+15)/3−15=−2 seconds.
- `bv-review-exact-average` · `answer, tolerance, solution` — 2+4=6 after eliminating bias.
- `bv-review-variance-from-error` · `answer, tolerance, solution` — 14−4−3=7 squared seconds.
- `bv-review-equal-error` · `answer, tolerance, solution` — 16+2−4=14 for the variance on the second model.
- `bv-review-early-choice` · `options[a,b,c], solution` — Held-out 15<23; neither training performance nor a large gap outranks validation MSE.
- `bv-review-ranking` · `options[a,b,c], solution` — Without common noise the simpler contributes 10 vs 13; its greater bias is outweighed by lower variance.
- `bv-recall-error-definition` · `rubric[refit,spread], exemplar, solution` — Both criteria require retraining at the same x and taking squared deviations around mean prediction. Both are present in exemplar and solution.
- `bv-recall-error-contrast` · `options[a,b,c], solution` — Target spread persists for an exact fixed conditional-mean predictor; squared bias and prediction variance are both zero.
- `bv-recall-error-formula` · `variables, answer, solution` — Taking b=−2,v=3,n=4 gives 11, as does the independent symbolic identity b²+v+n throughout the domain.
- `bv-recall-flexibility-definition` · `rubric[bias,variance], exemplar, solution` — Both criteria, exemplar and solution qualify the usual bias and variance changes as tendencies.
- `bv-recall-flexibility-contrast` · `options[a,b,c], solution` — Held-out MSE estimates predictive error; training MSE benefits from reuse and a small gap also occurs with high error on both sets.
- `bv-recall-flexibility-direction` · `options[a,b,c], solution` — At fixed noise the sign is determined by the sum of a negative bias change and a positive variance change. Exact offset gives zero.
- `bv-explain-trade-off` · `rubric[trade,noise,held-out], exemplar, solution` — All three criteria appear in the exemplar and solution: excess variance increase, common noise and selection by held-out MSE.

Independent correction check of bv-same-average. Two predictors evaluated against the same random Y at fixed X=x have the same irreducible variance Var(Y|X=x) whatever their mean predictions. Conversely, two settings can have the same mean prediction yet different target-noise variances (for example Y equal to ±1 versus ±2 with equal probability). Equal means alone do not establish equal noise.
