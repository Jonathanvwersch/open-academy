# Variational autoencoders

[Kingma and Welling, §§2.1–2.4, §3 and Appendix B](https://arxiv.org/pdf/1312.6114)

| Passage and checked fields | Verification |
|---|---|
| vae-probabilistic-model — tldr L24, explain L28, Which codes could explain an image? L29, Two ways to reach the decoder L39, figure/accessible description L44, worked L67 | Drawing the prior then decoder gives a joint law. For equal prior weights, stripe probability .5×.25+.5×.75=.5 and posterior chance of b after stripe is .375/.5=.75. The encoder instead approximates inference from a known x. |
| vae-training-bound — tldr L93, explain L97, Score the observed image L98, What makes it a bound? L112, worked L128 | The ELBO is expected decoder log-likelihood minus KL(q||prior); its gap to log evidence is KL(q||posterior). Bounds −5 and −4 favor B despite worse decoder score, without ranking exact evidence from bounds alone. |
| vae-sample-a-code — tldr L149, explain L153, Stretch and shift a Gaussian draw L154, figure/accessible description L165, Change the encoder and reuse the noise L180, When one bell is too simple L186, worked L189, Python L199 | Sampling z=μ+σε with μ=2, σ=3 and ε=−1 gives −1. Code returned −1. Differentiation can hold the parameter-independent noise draw fixed. |
| vae-gaussian-penalty — tldr L218, explain L222, Compare two Gaussian bells L223, Write a loss to minimise L233, When a code stops carrying information L237, worked L240, Python L252 | For a diagonal Gaussian against a standard normal, 0.5×(μ²+variance−1−log variance) gives 2 for μ=−2, variance=1. Sample reconstruction log score −3 yields estimated negative bound 5; code printed 5.0. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
