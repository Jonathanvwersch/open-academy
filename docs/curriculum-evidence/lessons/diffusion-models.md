# Denoising diffusion models

[Ho et al., §§2–3, Eqs. 2, 4, 11–14 and Algorithms 1–2](https://arxiv.org/pdf/2006.11239)

| Passage and checked fields | Verification |
|---|---|
| diff-forward-process — tldr L24, explain L29, Turning data into noise L30, figure/accessible description L41, Why both factors use square roots L67, How step size changes the mix L77, worked L86, Python L100 | In one Gaussian step with beta .36, signal/noise coefficients are .8/.6. Applying them coordinatewise yields (.7,−1.1). A schedule approaching low cumulative signal makes the terminal distribution approximately normal. |
| diff-closed-form-jump — tldr L124, explain L129, Why we need a shortcut L130, Combining two steps into one L134, How signal and noise trade places over time L152, figure/accessible description L157, worked L182 | With two retention factors .8, cumulative retention is .64; a single marginal draw uses .8x₀+.6ε. It yields the same worked (.7,−1.1). This is equality in distribution; coupling individual path draws would require the associated combined noise. |
| diff-noise-prediction — tldr L208, explain L213, The simplified training objective L214, figure/accessible description L230, Why the network takes the step index L260, worked L269 | Noise target (.5,−.5) vs prediction (.4,−.4) gives squared sum .02. Reconstructing clean x yields ((.7−.24)/.8,(−1.1+.24)/.8)=(.575,−1.075). Averaged per-coordinate MSE would use another constant factor. |
| diff-reverse-sampling — tldr L292, explain L297, Stepping backward from pure noise L298, figure/accessible description L309, Why we still add noise while denoising L338, Slow sampling with many steps L342, worked L345, Python L362 | With beta .36 and cumulative retention .36, β/sqrt(1−αbar)=.45; the specified vector and predicted noise give mean (.5,−1), then adding (.3,−.3) yields (.8,−1.3), as printed by the code. Last step suppresses new noise. The stated reverse variance is one fixed choice. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L390 | diff-forward-process | Scaling the prior component by √(1−β) and independent unit noise by √β preserves unit variance when the starting variance is one. |
| Bullet 2, L391 | diff-closed-form-jump | Recursively substituting noising steps gives the product signal coefficient. The independent Gaussian noise terms combine with variance 1−ᾱ. |
| Bullet 3, L392 | diff-noise-prediction | The target is the sampled forward noise. Squared-error prediction on (xₜ,t) trains one shared denoiser. |
| Bullet 4, L393 | diff-reverse-sampling | A reverse update draws fresh Gaussian noise at intermediate steps; setting the last noise to zero leaves the final predicted mean. The Gaussian starting state approximates the forward endpoint. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/diffusion-models.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A noisy input √ᾱx+√(1−ᾱ)ε with standard normal ε interpolates in distribution toward noise as ᾱ decreases. Denoising uses a learned reverse model.

- Opening L17 (“A diffusion model learns to turn noise into new…”) → diff-reverse-sampling, L300 (“Once the noise predictor \epsilon_\theta(x_t, t) is trained, we…”).
- Opening L19 (“Diffusion models split generation into many…”) → diff-reverse-sampling, L344 (“Generation can be slow. With image data, small forward steps…”).
- Recap L7, vaes. The reparameterization z=μ+σ⊙ε, ε∼N(0,I), has the stated diagonal Gaussian and exposes a differentiable path from reconstruction to μ and σ. [Prerequisite lesson](../../../content/lessons/vaes.yaml).
- Recap L9, gaussian-distribution. A Gaussian density integrates to one. Its height need not be ≤1, and mass in an interval is an integral. Center μ and positive scale σ determine its symmetric shape. [Prerequisite lesson](../../../content/lessons/gaussian-distribution.yaml).
- Recap L11, vectors. With u=(1,2) and v=(−1,3), 2u+.5v=(1.5,5.5). Noise and signal can be scaled entrywise before addition. [Prerequisite lesson](../../../content/lessons/vectors.yaml).
- Recap L13, loss-functions. Residuals +2 and −2 average to zero, while MAE and MSE are 2 and 4. The chosen training loss controls how examples contribute. [Prerequisite lesson](../../../content/lessons/loss-functions.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| diff-forward-process | L25 → L32, L26 → L34, L27 → L75, L28 → L34 | L41, Forward diffusion chain from left to right: clean data x0 moves… (visible labels include x0, x2, Each step keeps √(1 −…) |
| diff-closed-form-jump | L125 → L185, L126 → L132, L127 → L183, L128 → L179 | L157, Plot of signal weight sqrt(alpha_bar_t) in blue and noise weight… (visible labels include 1.0, 500, noise weight √(1 − ᾱt)) |
| diff-noise-prediction | L209 → L222, L210 → L216, L211 → L272, L212 → L216 | L230, Diffusion training loop diagram from left to right. Clean data x0,… (visible labels include data x0, network εθ, true noise ε is the…) |
| diff-reverse-sampling | L293 → L300, L294 → L351, L295 → L340, L296 → L344 | L309, Reverse denoising chain from left to right. Starting from fresh… (visible labels include xT, + σ2z, Use the reverse mean and…) |
