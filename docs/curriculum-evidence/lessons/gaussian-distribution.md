# Gaussian distribution

[Goodfellow, Bengio and Courville, §§3.3–3.9, distributions, conditioning and Gaussian variables](https://www.deeplearningbook.org/contents/prob.html)

| Passage and checked fields | Verification |
|---|---|
| gauss-centre-spread — tldr L22, explain L27, Readings around a centre L28, Why we square the distances L34, Taking the square root L46, worked L53 | Readings centered on 100 have squared deviations totaling 20; descriptive variance 4 and SD 2 use divisor 5. Sample variance would instead divide by 4. |
| gauss-bell-area — tldr L76, explain L80, Grouping response times into intervals L81, figure/accessible description L92, Height times width gives area L99, Chances within one, two or three standard deviations L107, worked L112 | 96 to 104 corresponds to ±2σ and approximately .9545 probability. Density times narrow bin width approximates mass. |
| gauss-density-formula — tldr L135, explain L139, Distance from the centre L140, figure/accessible description L147, How height falls away from the peak L158, Keeping area equal to one L166, worked L173 | At σ=2 the peak density is about .1995 per ms, half the σ=1 peak. The peak to one-SD density ratio is exp(.5)≈1.65. |
| gauss-small-effects — tldr L200, explain L204, Adding independent changes L205, figure/accessible description L212, figure/accessible description L222, When a bell becomes useful L229, Limitations L235, worked L240 | Independent fair dice total 7 in six of 36 ordered pairs. Many regular small contributions can approach normality; frequent delays 24.5 SD out contradict that tail model. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L268 | gauss-centre-spread | The five deviations have squared sum 20. Division by five and a square root give the descriptive SD of 2. |
| Bullet 2, L269 | gauss-bell-area | Integrating a standard normal over ±1, ±2, ±3 gives about .683,.954,.997. Interval mass is area. |
| Bullet 3, L270 | gauss-density-formula | Changing variables to standardized z introduces the 1/σ scale. Doubling σ halves the density at its center. |
| Bullet 4, L271 | gauss-small-effects | Five dice are still discrete and bounded. A bell shape can approximate the central region while failing in rare tails. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/gaussian-distribution.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A Gaussian density integrates to one. Its height need not be ≤1, and mass in an interval is an integral. Center μ and positive scale σ determine its symmetric shape.

- Opening L15 (“A Gaussian, or normal, distribution is a…”) → gauss-centre-spread, L30 (“Every Gaussian distribution has the same basic bell shape. Its…”).
- Opening L17 (“We can list the chances of the six faces of a…”) → gauss-small-effects, L246 (“2. Find one die's mean. We average its six equally likely faces.”).
- Recap L7, probability-basics. Expectation is Σpᵢxᵢ for a finite distribution. For a fair die P(even)=1/2 and P(6|even)=1/3, illustrating restriction of the denominator. [Prerequisite lesson](../../../content/lessons/probability-basics.yaml).
- Recap L11, descriptive-statistics. For 1,2,3 the sample mean is 2, centered squared sum is 2 and sample SD is 1. Under independent equal-variance sampling, mean standard error scales as 1/√n. [Prerequisite lesson](../../../content/lessons/descriptive-statistics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| gauss-centre-spread | L23 → L36, L24 → L59, L25 → L48, L26 → L30 | No embedded SVG |
| gauss-bell-area | L77 → L89, L78 → L103, L79 → L118 | L92, The blue curve shows the Gaussian model with mean 100 ms and standard… (visible labels include Density per ms, 92, Reading (ms)) |
| gauss-density-formula | L136 → L176, L137 → L162, L138 → L190 | L147, Both Gaussian curves peak at 100 ms. The orange curve has twice the… (visible labels include Density per ms, 104, 0.20) |
| gauss-small-effects | L201 → L231, L202 → L233, L203 → L237 | L212, This chart shows the chance of each total from two fair independent… (visible labels include Probability = pairs / 36, 6/36, Sum of two dice); L222, The grey bars show the exact probabilities for totals of five fair… (visible labels include Five dice: exact…, 15, Sum of five dice (bars…) |
