# Descriptive statistics

[Goodfellow, Bengio and Courville, §§5.4–5.5, estimators and maximum likelihood](https://www.deeplearningbook.org/contents/ml.html)

| Passage and checked fields | Verification |
|---|---|
| ds-centre-spread — tldr L20, explain L24, Average response time L25, Distances from the average L33, figure/accessible description L40, Spread in the original units L58, worked L65 | For 2,4,6, sample mean 4 and sum of squared deviations 8 give unbiased sample variance 4, SD 2. |
| ds-average-wobble — tldr L94, explain L98, Repeating the experiment L99, figure/accessible description L106, More trials reduce uncertainty L118, A range for the long-run average L128, figure/accessible description L133, figure/accessible description L153, worked L164 | Independent equal-variance observations yield SE≈2/√100=.2 and approximate two-SE interval [3.6,4.4]. Coverage describes repetitions. |
| ds-success-uncertainty — tldr L179, explain L183, Count each success as 1 L184, Where the spread comes from L190, When to trust the range L202, worked L207 | 80/100 gives plug-in Bernoulli SE .04 and approximate interval [.72,.88]; a normal approximation deteriorates near zero or one with few trials. |
| ds-compare-rates — tldr L233, explain L237, Look at the difference in rates L238, Combine the two uncertainties L248, Large and small experiments L260, figure/accessible description L265, Limits of the comparison L279, worked L284 | Independent groups add variance, giving SE≈.173 for .7 versus .9 at n=10 each. The rough ±.35 interval includes zero; paired groups need covariance. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
