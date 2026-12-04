# Gaussian mixtures

[Goodfellow, Bengio and Courville, §3.9.10, mixture distributions](https://www.deeplearningbook.org/contents/prob.html) and [§§19.1–19.2, lower bound and EM](https://www.deeplearningbook.org/contents/inference.html)

| Passage and checked fields | Verification |
|---|---|
| gmm-density — tldr L23, explain L27, Combine the bell curves L28, Two bells for document similarity L34, figure/accessible description L39, Write the mixture as a formula L58, worked L64 | At midpoint 2 both N(0,1) and N(4,1) densities equal exp(−2)/√(2π)≈.054. Mixing with positive weights summing to one preserves that midpoint height. |
| gmm-responsibility — tldr L86, explain L90, From a score to a component probability L91, Why dividing by the total works L99, Pick one group or share credit L103, worked L108 | At 1 the first posterior share is 1/(1+3 exp(−4))≈.948. At midpoint equal component heights leave the posterior at the prior weights. |
| gmm-refit — tldr L135, explain L139, Keep the shares fixed while refitting L140, Count each bell's share of the data L147, Find the new centre and spread L154, worked L166 | Shares .75 and .25 on values 0 and 4 have effective count 1, weighted mean 1 and variance .75+2.25=3. The mirrored component has mean 3. |
| gmm-cycle — tldr L195, explain L199, Repeat two updates L200, figure/accessible description L205, Check whether the fit improves L217, Why log-likelihood doesn't fall L221, Limitations L229, worked L234, Python L252 | Reexecuted E/M code gives weights .5 and variances 3 for both. The new log-likelihood improves by about .446. The exact posterior makes the lower bound tight at the old parameters. This does not guarantee the global maximum or exclude variance collapse. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
