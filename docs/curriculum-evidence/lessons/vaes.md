# Variational autoencoders

[Kingma and Welling, §§2.1–2.4, §3 and Appendix B](https://arxiv.org/pdf/1312.6114)

| Passage and checked fields | Verification |
|---|---|
| vae-probabilistic-model — tldr L24, explain L28, Which codes could explain an image? L29, Two ways to reach the decoder L39, figure/accessible description L44, worked L67 | Drawing the prior then decoder gives a joint law. For equal prior weights, stripe probability .5×.25+.5×.75=.5 and posterior chance of b after stripe is .375/.5=.75. The encoder instead approximates inference from a known x. |
| vae-training-bound — tldr L93, explain L97, Score the observed image L98, What makes it a bound? L112, worked L128 | The ELBO is expected decoder log-likelihood minus KL(q||prior); its gap to log evidence is KL(q||posterior). Bounds −5 and −4 favor B despite worse decoder score, without ranking exact evidence from bounds alone. |
| vae-sample-a-code — tldr L149, explain L153, Stretch and shift a Gaussian draw L154, figure/accessible description L165, Change the encoder and reuse the noise L180, When one bell is too simple L186, worked L189, Python L199 | Sampling z=μ+σε with μ=2, σ=3 and ε=−1 gives −1. Code returned −1. Differentiation can hold the parameter-independent noise draw fixed. |
| vae-gaussian-penalty — tldr L218, explain L222, Compare two Gaussian bells L223, Write a loss to minimise L233, When a code stops carrying information L237, worked L240, Python L252 | For a diagonal Gaussian against a standard normal, 0.5×(μ²+variance−1−log variance) gives 2 for μ=−2, variance=1. Sample reconstruction log score −3 yields estimated negative bound 5; code printed 5.0. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L274 | vae-probabilistic-model | Drawing z from the encoder is conditional reconstruction; generating new data draws z from the prior then uses the decoder. |
| Bullet 2, L275 | vae-training-bound | Substituting Bayes’ rule yields log p(x)=ELBO+KL(q(z|x)||p(z|x)); the gap vanishes for an exact posterior. |
| Bullet 3, L276 | vae-sample-a-code | With fixed ε sampled independently, z=μ+σε depends differentiably on both Gaussian parameters. |
| Bullet 4, L277 | vae-gaussian-penalty | With μ=0,v=1 the Gaussian KL is zero. Adding the KL to negative expected reconstruction log likelihood gives negative ELBO. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/vaes.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. The reparameterization z=μ+σ⊙ε, ε∼N(0,I), has the stated diagonal Gaussian and exposes a differentiable path from reconstruction to μ and σ.

- Opening L17 (“A variational autoencoder , or VAE , is a…”) → vae-probabilistic-model, L31 (“The encoder describes how likely different codes are for an…”).
- Opening L19 (“An ordinary autoencoder learns to copy an input…”) → vae-probabilistic-model, L35 (“- The prior p(z) is the model's distribution of codes before…”).
- Recap L7, autoencoders. For encoder E and decoder D, reconstruction loss compares x with D(E(x)). Coordinates of E(x) alone do not guarantee meaningful features. [Prerequisite lesson](../../../content/lessons/autoencoders.yaml).
- Recap L9, maximum-likelihood. Independent observation likelihoods multiply, hence positive likelihoods have additive logs. For known common Gaussian variance the negative log likelihood is an additive constant plus scaled squared error. [Prerequisite lesson](../../../content/lessons/maximum-likelihood.yaml).
- Recap L11, information-theory. For a known class with predicted probability 1/4, its log loss is ln 4 nats or 2 bits. Cross-entropy averages these surprises according to the target distribution. [Prerequisite lesson](../../../content/lessons/information-theory.yaml).
- Recap L13, gaussian-distribution. A Gaussian density integrates to one. Its height need not be ≤1, and mass in an interval is an integral. Center μ and positive scale σ determine its symmetric shape. [Prerequisite lesson](../../../content/lessons/gaussian-distribution.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| vae-probabilistic-model | L25 → L31, L26 → L36, L27 → L41 | L44, For reconstruction, an input image goes to the encoder and a code is… (visible labels include Reconstruction, Prior, using its chances) |
| vae-training-bound | L94 → L102, L95 → L131, L96 → L100 | No embedded SVG |
| vae-sample-a-code | L150 → L156, L151 → L194, L152 → L156 | L165, The noise number line marks minus one, zero and one. The code number… (visible labels include Noise, 1, 5) |
| vae-gaussian-penalty | L219 → L225, L220 → L229, L221 → L235 | No embedded SVG |
