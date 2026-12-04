# Answer-field review for gaussian-distribution

The field paths below are relative to each exercise ID in `content/exercises/gaussian-distribution.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](gaussian-distribution-blind.md).

- `gauss-spread-basics` · `options[a,b,c], solution` — The square root of mean squared centered distance has the units of the readings. Signed mean displacement is zero and no maximum is involved.
- `gauss-spread-why` · `options[a,b,c], solution` — Σ(xᵢ−mean)=0, whereas squared deviations preserve variation. The signs differ above and below mean, and subtracting keeps original units.
- `gauss-variance-template` · `params, answer_expr, tolerance, solution` — Three equally probable values m−d,m,m+d yield population variance (d²+0+d²)/3, giving 6 for d=3. The denominator reflects probabilities instead of the sample estimator.
- `gauss-sd-template` · `params, answer_expr, tolerance, solution` — The sampled variance s² has nonnegative square root s, for every integer s=1…8, retaining milliseconds as units.
- `gauss-shift` · `options[a,b,c], solution` — Adding 10 to both observations and mean cancels in centered differences. Only the mean shifts; either answer claiming changed spread fails.
- `gauss-scale` · `options[a,b,c], solution` — Scale factor two gives variance multiplier four and SD multiplier two, i.e., 16 ms² and 4 ms. Adjusting neither or doubling both fails the units/variance law.
- `gauss-area-basics` · `options[a,b,c], solution` — Integrating density over interval gives probability. Midpoint height without width or endpoint count alone cannot determine the integral.
- `gauss-area-why` · `options[a,b,c], solution` — Inside and outside exhaust the distribution. About 0.95 inside leaves 0.05 outside; neither peak normalization nor equal areas are required.
- `gauss-interval-template` · `params, answer_expr, tolerance, solution` — The empirical rule's upper endpoint is m+2s throughout the grid (seed 74). This is the approximate central range requested.
- `gauss-exact` · `options[a,b,c], solution` — Any singleton has Gaussian probability zero. The given 0.20 has units inverse ms and does not identify the peak; corrected c feedback covers both the unstated peak and its lack of point mass.
- `gauss-tail` · `options[a,b,c], solution` — Each tail beyond ±2σ gets 0.025 under the rule. 0.05 is both tails and 0.475 is the inner region from μ to μ+2σ.
- `gauss-range-transfer` · `options[a,b,c], solution` — [−1,+2] standard deviations gives 68+(95−68)/2=81.5 percent. Revised b describes the central 95% range without claiming it is the only interval with that mass; 68% omits the upper band.
- `gauss-formula-basics` · `options[a,b,c], solution` — With σ doubled, distance between matching quantiles doubles and the density maximum 1/(σ√2π) halves. A relocation or doubled height would contradict the Gaussian formula.
- `gauss-formula-why` · `options[a,b,c], solution` — z=(102−100)/2=1. This computes signed distance in SDs, neither a new mean nor a probability.
- `gauss-z-template` · `params, answer_expr, tolerance, solution` — For sampled x=m+ks and positive s, z=k throughout the integer range −3…3; seed k=0 is exactly at the mean.
- `gauss-density-template` · `params, answer_expr, tolerance, solution` — At x=m the exponential is one, leaving 1/(s√(2π)). Using π≈3.14159 for s=1…5 gives rounded 0.40,0.20,0.13,0.10,0.08 per ms.
- `gauss-tall` · `options[a,b,c], solution` — Normalization applies to area and allows 3.99 per ms at the peak. Density has units; exact-value probability is zero.
- `gauss-width-transfer` · `options[a,b,c], solution` — Variance 1 and 4 imply σ=1 and 2. A's peak is twice B's though both maxima occur at the same time. Fourfold would confuse variance with SD.
- `gauss-sums-basics` · `options[a,b,c], solution` — The elementary CLT applies to sums of iid nonconstant bounded effects. Repeating one disturbance violates independence and one arbitrary draw is not a many-term sum.
- `gauss-sums-why` · `options[a,b,c], solution` — Fair independent dice make all 36 ordered pairs equiprobable. (1,1) versus six pairs (1,6)…(6,1) yields the ratio six, without biased faces or adjustment between dice.
- `gauss-dice-template` · `params, answer_expr, tolerance, solution` — For target t=2…7, first die may take 1…t−1 and the second is determined. Gives t−1 valid pairs in all six cases.
- `gauss-independence` · `options[a,b,c], solution` — Bounded, varying iid terms meet the finite-variance sufficient conditions. Dependence or a dominant term can spoil the bell approximation. Revised a explains boundedness and nonzero variation rather than implying boundedness is necessary.
- `gauss-count-limit` · `options[a,b,c], solution` — A Gaussian puts positive probability on negative intervals and zero probability on the countable set of possible integer counts. Neither a fractional mean nor a small mean makes its SD undefined.
- `gauss-outliers` · `options[a,b,c], solution` — 8% outside three fitted SDs is much larger than the bell-rule 0.3%. The discrepancy concerns tails; rescaling units leaves standardized exceedances fixed.
- `gauss-explain` · `rubric[shape,width,area], exemplar, solution` — The three rubric elements and exemplar cover μ (location), σ=√variance (width) and interval integral. Revised question explicitly asks about the width relationship used for grading.
- `gauss-recall-spread-say` · `rubric[point1,point2], exemplar` — Both criteria and exemplar require the mean's position, SD's scale and σ=√variance.
- `gauss-recall-spread-contrast` · `options[a,b,c], solution` — Change μ alone to translate while keeping σ fixed. Changing variance or SD instead changes width without moving the center.
- `gauss-recall-spread-formula` · `answer, variables, solution` — For positive v, σ=√v. The sampled range includes v=0.25 giving σ=0.5.
- `gauss-recall-area-say` · `rubric[point1,point2], exemplar` — The rubric and exemplar cover the area over a particular interval and unit area over the entire real line.
- `gauss-recall-area-contrast` · `options[a,b,c], solution` — Midpoint distance and height alone omit interval width; only the integral over the interval has the required meaning.
- `gauss-recall-area-formula` · `answer, variables, solution` — Nearly constant height h across width w gives hw. The sampled product stays ≤0.05 and has no units.
- `gauss-recall-density-say` · `rubric[point1,point2], exemplar` — Both rubric points cover subtraction, division, sign and unit cancellation. Revised prompt explicitly asks about units, as the second criterion does.
- `gauss-recall-density-contrast` · `options[a,b,c], solution` — Doubling σ doubles widths between corresponding quantiles and halves peak height. The opposite scaling belongs to σ/2; doubling both breaks normalization.
- `gauss-recall-density-formula` · `answer, variables, solution` — Standard Gaussian density at z times 1/σ gives exp(−(x−μ)²/(2σ²))/(σ√(2π)). Sampled σ>0; density is symmetric about μ.
- `gauss-recall-effects-say` · `rubric[point1,point2], exemplar` — Six equally likely ordered pairs yield seven and one yields two only when the pair is independent as well as individually fair. Revised prompt, rubric and exemplar name this. The second criterion identifies independence of the summands.
- `gauss-recall-effects-contrast` · `options[a,b,c], solution` — Clustering near μ and values on both sides fit a symmetric bell. Revised c feedback/solution quantify rarity in standard deviations: about 0.3% outside ±3σ for every σ>0.
- `gauss-recall-effects-formula` · `answer, variables, solution` — Var(X+Y)=a+b because independence supplies zero covariance. Formula uses variances directly.
- `gauss-review-mirrored-density` · `answer, tolerance, solution` — 37 lies seven units above 30; symmetry gives 23 below the mean with exactly matching density.
- `gauss-review-one-tail` · `answer, tolerance, solution` — At one SD above μ, the empirical rule gives about 50+68/2=84%. Exact Gaussian CDF about 84.13% is within the 0.2 point tolerance.
- `gauss-review-add-noise` · `answer, tolerance, solution` — Independent variance contributions are 9 and 16 mm². Square root of 25 mm² yields 5 mm.
- `gauss-review-density-ratio` · `answer, tolerance, solution` — Distances in SDs −1,+2 lead to density ratio exp[(4−1)/2]=4.481689…, rounding to 4.48.

Independent recheck. For a continuous Gaussian a single exact point has probability zero, while an interval probability integrates its density. Removing 480–490 from a central 480–520 interval subtracts positive mass. Bounded nonconstant identically distributed independent summands have finite positive variance, satisfying the classical CLT conditions. For two independent fair dice all 36 ordered pairs have probability 1/36; six yield seven and one yields two. A z-score is (reading−mean)/SD, dimensionless and defined for positive SD. The Gaussian two-sided tail beyond three SDs is erfc(3/√2)≈.0026998. The repaired recall and final prompts request the properties used in their rubrics.
