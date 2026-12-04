# Information theory

[Goodfellow, Bengio and Courville, §3.13, information theory](https://www.deeplearningbook.org/contents/prob.html)

| Passage and checked fields | Verification |
|---|---|
| it-surprise — tldr L22, explain L27, Rare outcomes tell us more L28, figure/accessible description L37, Measure surprise with a base-two logarithm L52, Why a logarithm? L62, worked L69 | Self-information is −log₂p. Probabilities .5 and .25 give 1 and 2 bits and independent-event surprises add. |
| it-entropy — tldr L91, explain L95, From one day to many L96, Outcomes that never happen L106, Compare different distributions L110, figure/accessible description L117, worked L141 | Weighting surprises by (.5,.25,.25) yields 1.5 bits. A zero-mass outcome contributes zero by the limiting convention. |
| it-cross-entropy — tldr L164, explain L168, Score one day's forecast L169, Average the daily losses L189, What if the forecast assigns zero probability? L197, worked L200 | Forecast (.25,.25,.5) produces weighted log loss 1.75 bits in the 50,25,25 frequency example. Zero forecast mass on an actual outcome makes population cross-entropy infinite. |
| it-kl — tldr L223, explain L227, Compare with the baseline L228, Swap actual and forecast probabilities L241, Why lowering cross-entropy helps L252, worked L255 | H(p,q)−H(p)=.25 bits for that weather forecast. A point mass against a fair coin has KL 1 bit; reversing them gives infinite KL. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
