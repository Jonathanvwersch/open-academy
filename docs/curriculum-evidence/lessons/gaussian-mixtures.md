# Gaussian mixtures

[Goodfellow, Bengio and Courville, §3.9.10, mixture distributions](https://www.deeplearningbook.org/contents/prob.html) and [§§19.1–19.2, lower bound and EM](https://www.deeplearningbook.org/contents/inference.html)

| Passage and checked fields | Verification |
|---|---|
| gmm-density — tldr L23, explain L27, Combine the bell curves L28, Two bells for document similarity L34, figure/accessible description L39, Write the mixture as a formula L58, worked L64 | At midpoint 2 both N(0,1) and N(4,1) densities equal exp(−2)/√(2π)≈.054. Mixing with positive weights summing to one preserves that midpoint height. |
| gmm-responsibility — tldr L86, explain L90, From a score to a component probability L91, Why dividing by the total works L99, Pick one group or share credit L103, worked L108 | At 1 the first posterior share is 1/(1+3 exp(−4))≈.948. At midpoint equal component heights leave the posterior at the prior weights. |
| gmm-refit — tldr L135, explain L139, Keep the shares fixed while refitting L140, Count each bell's share of the data L147, Find the new centre and spread L154, worked L166 | Shares .75 and .25 on values 0 and 4 have effective count 1, weighted mean 1 and variance .75+2.25=3. The mirrored component has mean 3. |
| gmm-cycle — tldr L195, explain L199, Repeat two updates L200, figure/accessible description L205, Check whether the fit improves L217, Why log-likelihood doesn't fall L221, Limitations L229, worked L234, Python L252 | Reexecuted E/M code gives weights .5 and variances 3 for both. The new log-likelihood improves by about .446. The exact posterior makes the lower bound tight at the old parameters. This does not guarantee the global maximum or exclude variance collapse. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L290 | gmm-density | At the midpoint both components give the same height, which is unchanged by a convex weighted sum. |
| Bullet 2, L291 | gmm-responsibility | Dividing a component’s weighted density by the mixture density yields the component posterior and makes responsibilities sum to one. |
| Bullet 3, L292 | gmm-refit | With effective count one, weights .75,.25 on 0,4 give mean 1 and variance 3. |
| Bullet 4, L293 | gmm-cycle | The exact E-step makes the variational lower bound tight; an improving M-step thus cannot lower observed log likelihood. Multiple optima and singular solutions can still occur. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/gaussian-mixtures.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Positive mixture weights summing to one preserve normalization under addition of component densities. Posterior responsibility divides a weighted density by their sum.

- Opening L16 (“A Gaussian mixture is a probability density…”) → gmm-density, L30 (“A Gaussian mixture model adds Gaussian densities with…”).
- Opening L18 (“Suppose a text model gives each pair of…”) → gmm-density, L36 (“The bell for unrelated articles has mean 0 and weight 1/4 . The…”).
- Recap L6, k-means. A row nearer center 1 than center 2 is assigned to center 1 under squared Euclidean distance. The assigned rows' arithmetic mean minimizes their within-cluster squared error. [Prerequisite lesson](../../../content/lessons/k-means.yaml).
- Recap L8, gaussian-distribution. A Gaussian density integrates to one. Its height need not be ≤1, and mass in an interval is an integral. Center μ and positive scale σ determine its symmetric shape. [Prerequisite lesson](../../../content/lessons/gaussian-distribution.yaml).
- Recap L10, maximum-likelihood. Independent observation likelihoods multiply, hence positive likelihoods have additive logs. For known common Gaussian variance the negative log likelihood is an additive constant plus scaled squared error. [Prerequisite lesson](../../../content/lessons/maximum-likelihood.yaml).
- Recap L12, bayes-rule. Prior .2, true-positive rate .9 and false-positive rate .15 give posterior .18/(.18+.12)=.6. [Prerequisite lesson](../../../content/lessons/bayes-rule.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| gmm-density | L24 → L30, L25 → L60, L26 → L60 | L39, The blue and orange dashed curves are the weighted Gaussians centred… (visible labels include Density, 4, Mixture) |
| gmm-responsibility | L87 → L119, L88 → L101, L89 → L95 | No embedded SVG |
| gmm-refit | L136 → L169, L137 → L172, L138 → L158 | No embedded SVG |
| gmm-cycle | L196 → L235, L197 → L235, L198 → L231 | L205, The E-step finds responsibilities and passes them to the M-step,… (visible labels include E-step, M-step, Use the updated…) |
