# Minibatch SGD

[Goodfellow et al., §8.1.3 and §8.3.1](https://www.deeplearningbook.org/contents/optimization.html) relates minibatch gradients and full-data gradients under sampling.

| Passage and checked fields | Verification |
|---|---|
| sgm-average-slopes — tldr L18, explain L22, Choosing the examples for one update L23, figure/accessible description L41, Averaging, then moving L53, Three sizes of batch L74, worked L83 | For the stated mean squared loss, slopes 4 and 0 average to 2 and the single update gives 2.8. Sequential single-example updates generally differ. |
| sgm-count-passes — tldr L105, explain L109, Moving through all four examples L110, figure/accessible description L117, Count the updates L131, Changing the order next time L153, worked L158 | At 2.8 the second pair gives −4.4,−8.4 and mean −6.4, so the epoch ends at 3.44. Two batches consume four examples once. If a remainder batch is retained, the update count rounds up. |
| sgm-choose-size — tldr L180, explain L185, When two batches disagree L186, figure/accessible description L193, Less work, less reliable directions L210, Limitations L222, worked L225 | At the full-data minimizer 4 the lower pair has slope +4 and the upper pair −4; full loss =5+(w−4)² goes to 5.16 after the lower pair. An individual sampled update can increase full loss. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L255 | sgm-average-slopes | Averaging the per-example derivatives evaluated at one parameter point gives the batch derivative. Sequentially taking individual steps need not agree. |
| Bullet 2, L256 | sgm-average-slopes | The three cases differ by the number of examples contributing to one derivative estimate. |
| Bullet 3, L257 | sgm-count-passes | A shuffled pass with a partial final batch still visits all examples once. Its average divides by that final batch’s actual size. |
| Bullet 4, L258 | sgm-choose-size | Smaller random batches usually increase sampling variability. Descending the batch loss does not imply descent on every example or on the full data. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/sgd-minibatch.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A batch of two gradients +4 and −2 averages to +1. Updating with its negative direction differs from following either single-example gradient.

- Opening L11 (“Stochastic and minibatch gradient descent train…”) → sgm-average-slopes, L80 (“- Minibatch gradient descent uses more than one example but…”).
- Opening L13 (““Stochastic” means random, referring to how we…”) → sgm-average-slopes, L79 (“- Stochastic gradient descent (SGD) uses one random example. If…”).
- Recap L7, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| sgm-average-slopes | L19 → L82, L20 → L38, L21 → L89 | L41, At w equals 3, targets 1 and 3 give slopes 4 and 0. Average those two… (visible labels include target = 1, slope 0, one update: 3 → 2.8) |
| sgm-count-passes | L106 → L164, L107 → L114, L108 → L139 | L117, One epoch covers targets 1, 3, 5 and 7 in two batches of two. The… (visible labels include targets 1, 3, targets 5, 7, 4 examples · 2 updates ·…) |
| sgm-choose-size | L181 → L224, L182 → L218, L183 → L224, L184 → L226 | L193, Two alternative batch updates from w equals 4 with learning rate 0.1.… (visible labels include targets 1, 3: average…, 3.6, no change: stay at 4) |
