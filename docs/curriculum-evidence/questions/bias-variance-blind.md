# Independent answers for bias-variance

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `bv-centre-and-target` — a. Bias averages predictions over retraining and subtracts the true conditional mean.
- `bv-why-prediction-centre` — a. Prediction variance measures spread across fitted predictions around their own mean.
- `bv-repeated-fit-template` — 24. Prediction mean 50, bias −3, variance 9, noise 6, total 9+9+6.
- `bv-same-average` — 9. Both centers are 15 and noise identical, while prediction variance changes from zero to 9.
- `bv-noise-floor` — a. Both squared bias and model variance vanish, leaving target noise variance.
- `bv-api-forecast` — 5. Prediction mean 9 vs true 8 gives bias² 1; prediction variance 4, so 10−1−4.
- `bv-flexibility-effect` — a. Conventionally greater flexibility reduces approximation bias but amplifies sample-to-sample differences.
- `bv-why-smooth-curve` — a. The reduction in bias² exceeded the extra prediction variance.
- `bv-new-variance-template` — 13. Change −2=−9+Δvariance implies variance rises seven from six.
- `bv-validation-choice` — smooth. MSEs (1+36)/2=18.5, (16+16)/2=16, (36+4)/2=20.
- `bv-noise-change` — a. Common additive noise term cancels from the MSE difference.
- `bv-flexibility-reversal` — 5. Changes −2 and +3 differ by +5.
- `bv-review-spread-and-shift` — a. The mean prediction lies below target mean, and predictions do not vary over fits.
- `bv-review-vanishing-benefit` — a. New squared bias cannot go below zero, and variance strictly increases while noise is unchanged.
- `bv-review-signed-bias` — −2. Mean 39/3=13 vs target mean 15.
- `bv-review-exact-average` — 6. Remaining variance 2 and noise 4.
- `bv-review-variance-from-error` — 7. 14−(−2)²−3.
- `bv-review-equal-error` — 14. Equal total needs 4+v=16+2.
- `bv-review-early-choice` — a. 15 is lower than 23 on validation.
- `bv-review-ranking` — a. Simpler has 9+1=10, complex 1+12=13, before adding the same noise variance.
- `bv-recall-error-definition` — Retrain the same procedure on new training samples and predict at the same input. Prediction variance averages squared distances of those predictions from their own across-training mean.
- `bv-recall-error-contrast` — a. Irreducible target noise.
- `bv-recall-error-formula` — b^2+v+n.
- `bv-recall-flexibility-definition` — Usually increasing flexibility lets the average fit track the target more closely, reducing squared bias, but makes the fitted predictions more sensitive to training samples, raising variance.
- `bv-recall-flexibility-contrast` — a. Compare validation MSE.
- `bv-recall-flexibility-direction` — a. ΔMSE=Δbias²+Δvariance, so positive increase requires the variance increase to exceed bias² savings.
- `bv-explain-trade-off` — At the fixed input, common target noise contributes equal variance. Increased fitted-prediction variance can outweigh reduced squared bias, raising expected MSE. Compare MSE on a common representative held-out validation sample and select the lower value.
