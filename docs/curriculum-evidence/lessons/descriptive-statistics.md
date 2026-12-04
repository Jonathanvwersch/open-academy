# Descriptive statistics

[Goodfellow, Bengio and Courville, §§5.4–5.5, estimators and maximum likelihood](https://www.deeplearningbook.org/contents/ml.html)

| Passage and checked fields | Verification |
|---|---|
| ds-centre-spread — tldr L20, explain L24, Average response time L25, Distances from the average L33, figure/accessible description L40, Spread in the original units L58, worked L65 | For 2,4,6, sample mean 4 and sum of squared deviations 8 give unbiased sample variance 4, SD 2. |
| ds-average-wobble — tldr L94, explain L98, Repeating the experiment L99, figure/accessible description L106, More trials reduce uncertainty L118, A range for the long-run average L128, figure/accessible description L133, figure/accessible description L153, worked L164 | Independent equal-variance observations yield SE≈2/√100=.2 and approximate two-SE interval [3.6,4.4]. Coverage describes repetitions. |
| ds-success-uncertainty — tldr L179, explain L183, Count each success as 1 L184, Where the spread comes from L190, When to trust the range L202, worked L207 | 80/100 gives plug-in Bernoulli SE .04 and approximate interval [.72,.88]; a normal approximation deteriorates near zero or one with few trials. |
| ds-compare-rates — tldr L233, explain L237, Look at the difference in rates L238, Combine the two uncertainties L248, Large and small experiments L260, figure/accessible description L265, Limits of the comparison L279, worked L284 | Independent groups add variance, giving SE≈.173 for .7 versus .9 at n=10 each. The rough ±.35 interval includes zero; paired groups need covariance. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L312 | ds-centre-spread | For the times 2,4,6 the center is 4 and sample SD 2; squaring SD yields variance in squared units. |
| Bullet 2, L313 | ds-average-wobble, ds-success-uncertainty | Independent equal-variance samples give Var(mean)=σ²/n. A Bernoulli observation gives variance p(1−p), replaced by the sample estimate in the plug-in SE. |
| Bullet 3, L314 | ds-average-wobble, ds-success-uncertainty | Approximately normal repeated estimates place about 95% inside two standard errors. This is a repeated-interval coverage statement. |
| Bullet 4, L315 | ds-compare-rates | Independent rate differences add their sampling variances. The ten-success/ten-failure counts are an approximation heuristic, not a guarantee of exact coverage. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/descriptive-statistics.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For 1,2,3 the sample mean is 2, centered squared sum is 2 and sample SD is 1. Under independent equal-variance sampling, mean standard error scales as 1/√n.

- Opening L11 (“The mean gives the average, and variance…”) → ds-average-wobble, L130 (“For independent trials under the same conditions and with…”).
- Opening L13 (“A confidence interval uses the results to…”) → ds-average-wobble, L150 (“Each line below is one experiment's interval. It captures the…”).
- Opening L15 (“A code assistant passes 9 of 10 programming…”) → ds-average-wobble, L101 (“The standard error , or SE , is the standard deviation of the…”).
- Recap L7, probability-basics. Expectation is Σpᵢxᵢ for a finite distribution. For a fair die P(even)=1/2 and P(6|even)=1/3, illustrating restriction of the denominator. [Prerequisite lesson](../../../content/lessons/probability-basics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ds-centre-spread | L21 → L27, L22 → L56, L23 → L77 | L40, Response times 2, 4 and 6 seconds on a number line. Their mean is 4.… (visible labels include −2, 2, response time (seconds)) |
| ds-average-wobble | L95 → L101, L96 → L120, L97 → L170 | L106, Two rows of example averages on the same time axis. The individual… (visible labels include Dots stack when batch…, 3.8, batch average time…); L133, A bell shape for averages across repeated experiments. The shaded… (visible labels include About 95% of averages…, −2 SE, +2 SE, long-run average); L153, Five illustrative intervals for average response time, each extending… (visible labels include long-run average = 4…, 3.4, 4.6 seconds) |
| ds-success-uncertainty | L180 → L210, L181 → L213, L182 → L208 | No embedded SVG |
| ds-compare-rates | L234 → L287, L235 → L290, L236 → L258 | L265, The dashed line at zero marks no change in success chance. With 160… (visible labels include zero = no improvement, 0, updated minus original…) |
