# Answer-field review for descriptive-statistics

The field paths below are relative to each exercise ID in `content/exercises/descriptive-statistics.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](descriptive-statistics-blind.md).

- `ds-spread-basics` · `options[a,b,c], solution` — Sample SD is a nonnegative measure of individual spread with original units. Sum is a total, and the probability of an observation equalling the mean is dimensionless.
- `ds-squares-why` · `options[a,b,c], solution` — Centered deviations −2,0,2 sum to zero while their squares sum to eight. Squaring changes variance units, not the mean of the raw times.
- `ds-mean-template` · `params, answer_expr, tolerance, solution` — For every permitted m,d, offsets −2d,−d,+3d sum to zero, so the sum is 3m and the mean is m.
- `ds-variance-template` · `params, answer_expr, tolerance, common_wrong, solution` — Deviations −d,0,d give Q=2d². Sample denominator 2 yields d². The alternative 2d²/3 divides by n instead.
- `ds-shift-spread` · `options[a,b,c], solution` — Each xᵢ+3−(mean+3) equals xᵢ−mean; only the location changes. Neither both statistics nor the SD alone increase.
- `ds-latency-spread` · `answer, tolerance, solution` — Mean 10, sample variance (4+0+4)/2=4, standard deviation √4=2 ms.
- `ds-se-basics` · `options[a,b,c], solution` — SE is the SD of the sampling distribution of the mean. Within-sample SD describes observations and neither quantity bounds every observation.
- `ds-se-why` · `options[a,b,c], solution` — 2/√100=0.2 estimates mean uncertainty. Observations retain their original times and future times are not restricted to this margin.
- `ds-mean-se-template` · `params, answer_expr, tolerance, common_wrong, solution` — n=k² gives s/√n=s/k throughout the grid; s/k² is the erroneous division by n. Revised wording also handles sampled s=1.
- `ds-rate-se-template` · `params, answer_expr, tolerance, solution` — Fixed p̂=0.8 gives sqrt(0.16/(10k)²)=0.04/k for k=1,2,4. Each sampled setup has enough successes and failures for the lesson approximation.
- `ds-fourfold` · `options[a,b,c], solution` — Fixed individual spread divided by √400 instead of √100 halves SE. Revised a feedback explicitly says inverse square-root scaling.
- `ds-camera-independence` · `options[a,b,c], solution` — There is exactly one sampled prompt. Replicates might give independent random responses conditional on that prompt but cannot provide 100 distinct sampled prompts. Revised b/c options identify the sampling unit and b feedback counts it.
- `ds-interval-basics` · `options[a,b,c], solution` — The interval addresses the unknown fixed success chance. Future binary outcomes and future rates are other quantities and need not equal the estimate.
- `ds-interval-why` · `options[a,b,c], solution` — The margin equals 2×0.04=0.08, about the estimated 0.8. The fraction failing is 0.2, and the interval does not require flipping eight outcomes on repetition.
- `ds-interval-template` · `params, answer_expr, tolerance, common_wrong, solution` — Each generated upper endpoint is m+2e/10, while m+e/10 is one SE too low. Seed 1 gives 6.2.
- `ds-coverage` · `options[a,b,c], solution` — Across samples, intervals vary while μ remains fixed. Coverage refers to the fraction of intervals containing μ; neither individual equality with μ nor merely including the sample estimate is the criterion.
- `ds-small-comparison` · `options[a,b,c], solution` — Observed gap is 9/10−7/10=0.2, not 2/9. One and three failures violate the stated normal approximation rule. Moved the misconception category from keyed a to erroneous b.
- `ds-new-setting` · `options[a,b,c], solution` — With p̂=1 the plug-in SE is zero, but zero failures make normal approximation inappropriate. Independence alone does not provide a perfect-success guarantee.
- `ds-explain` · `rubric[spread-versus-uncertainty,interval,larger-experiment], exemplar` — All three required rubric items distinguish individual and estimator spread, compute [0.03,0.17] and interpret its positive lower bound. The exemplar states the approximation assumptions conditionally.
- `ds-rate-basics` · `options[a,b,c], solution` — Binary observations sum to the count of successes; dividing by n gives the sample rate. Its nonbinary average does not eliminate uncertainty about future observed rates.
- `ds-rate-why` · `options[a,b,c], solution` — p(1−p)²+(1−p)p²=p(1−p). This calculation weights the two observed outcomes; it neither makes incompatible outcomes simultaneous nor discards failures.
- `ds-difference-basics` · `options[a,b,c], solution` — A positive difference interval [0.02,0.08] excludes equality and supports improvement under the test conditions. It estimates neither rate individually.
- `ds-difference-why` · `options[a,b,c], solution` — Independence sets covariance to zero, so both estimated rate variances add. Measurement order and individual binary outcomes do not remove either uncertainty term.
- `ds-difference-se-template` · `params, answer_expr, tolerance, common_wrong, solution` — Inputs 0.03k and 0.04k form the 3:4:5 triangle, giving 0.05k. Adding SEs instead gives the incorrectly authored-as-distractor 0.07k.
- `ds-difference-upper-template` · `params, answer_expr, tolerance, solution` — Combining independent SEs gives 0.05k. The upper endpoint is d/10+2×0.05k; the seed instance is 0.4.
- `ds-overlap` · `options[a,b,c], solution` — The difference interval 0.02…0.14 excludes zero. Overlapping individual intervals do not establish equality, and ignoring baseline uncertainty misstates the comparison.
- `ds-warehouse-comparison` · `options[a,b,c], solution` — 0.04±0.06=[−0.02,0.10]. Zero and positive/negative changes are compatible; the interval proves neither a positive gain nor exact equality.
- `ds-recall-spread-say` · `rubric[point1,point2], exemplar` — Rubric asks for squared deviations from the sample mean and square root back to original units. The exemplar satisfies both.
- `ds-recall-spread-contrast` · `options[a,b,c], solution` — Variance has squared-second units, and the mean is a location. Only sample SD quantifies the requested spread in seconds.
- `ds-recall-spread-formula` · `answer, variables, solution` — Q/(n−1) is sample variance given n≥2. Prompt now states that condition, which already held on all sampled n values.
- `ds-recall-mean-se-say` · `rubric[point1,point2], exemplar` — Mean SE describes variation across repeated equal-sized samples; under comparable independent draws and fixed spread it decreases as 1/√n. Both required criteria appear in the exemplar.
- `ds-recall-mean-se-contrast` · `options[a,b,c], solution` — Coverage concerns intervals containing the fixed mean, not equality of sample means or fraction of individual times inside the interval.
- `ds-recall-mean-se-formula` · `answer, variables, solution` — s/√n has original time units. At n=25 the value is s/5; n sampled in {2,25,100,400} prevents a zero divisor.
- `ds-recall-rate-se-say` · `rubric[point1,point2], exemplar` — The 1/0 coding and sampling variability of the rate appear in both criteria and the exemplar; SE applies to the proportion, not to a single binary indicator.
- `ds-recall-rate-se-contrast` · `options[a,b,c], solution` — The lesson's heuristic needs enough observed outcomes of both types in representative independent trials. One failure leaves a sparse tail; a single reused object cannot represent varied objects.
- `ds-recall-rate-se-formula` · `answer, variables, solution` — Bernoulli mean plug-in SE is sqrt(p̂(1−p̂)/n). It is an estimate and can be zero at observed boundaries; large-sample interval reliability is addressed separately.
- `ds-recall-difference-say` · `rubric[point1,point2,conditions], exemplar` — Updated minus original estimates change. Positive and negative intervals have opposing interpretations; exclusion of zero supports a difference. Revised prompt asks for the previously implicit conditions criterion.
- `ds-recall-difference-contrast` · `options[a,b,c], solution` — A difference interval containing zero is compatible with equality and other values. It cannot establish exact equality or a definite decrease.
- `ds-recall-difference-formula` · `answer, variables, solution` — For independent rates Var(A−B)=a²+b² and SE is its square root. With 0.03 and 0.04 the result is 0.05.
- `ds-review-missing-mean-value` · `answer, tolerance, solution` — Four times total 32 seconds, the known times 21; missing time 11.
- `ds-review-fourfold-count` · `answer, tolerance, solution` — With fixed individual spread, scaling SE by 1/3 requires scaling n by nine. From 25 to 225 achieves 0.2.
- `ds-review-rate-se` · `answer, tolerance, solution` — A has sqrt(0.25/100)=0.05, B sqrt(0.16/100)=0.04. Their ratio in the requested order is 1.25.
- `ds-review-rate-difference-endpoint` · `options[a,b,c], solution` — The independent-rate SE is 5 percentage points. The increase is 16 points and interval [6,26] supports some increase but includes increases under ten points, so b alone is warranted.

Independent recheck. For ds-mean-se-template with independent draws of common finite variance σ², Var(mean)=σ²/n; replacing σ with sample SD gives the estimate s/√n and quadrupling n halves it (ds-fourfold). For ds-camera-independence, 100 stochastic runs conditional on one prompt still yield only one sampled prompt. ds-small-comparison now places the misconception tag on a distractor. ds-recall-spread-formula requires n>1 for Q/(n−1). ds-recall-difference-say asks for the conditions for an approximate interval; independence and adequate counts matter for the two-SE approximation.
