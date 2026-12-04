# Denoising diffusion models

[Ho et al., §§2–3, Eqs. 2, 4, 11–14 and Algorithms 1–2](https://arxiv.org/pdf/2006.11239)

| Passage and checked fields | Verification |
|---|---|
| diff-forward-process — tldr L24, explain L29, Turning data into noise L30, figure/accessible description L41, Why both factors use square roots L67, How step size changes the mix L77, worked L86, Python L100 | In one Gaussian step with beta .36, signal/noise coefficients are .8/.6. Applying them coordinatewise yields (.7,−1.1). A schedule approaching low cumulative signal makes the terminal distribution approximately normal. |
| diff-closed-form-jump — tldr L124, explain L129, Why we need a shortcut L130, Combining two steps into one L134, How signal and noise trade places over time L152, figure/accessible description L157, worked L182 | With two retention factors .8, cumulative retention is .64; a single marginal draw uses .8x₀+.6ε. It yields the same worked (.7,−1.1). This is equality in distribution; coupling individual path draws would require the associated combined noise. |
| diff-noise-prediction — tldr L208, explain L213, The simplified training objective L214, figure/accessible description L230, Why the network takes the step index L260, worked L269 | Noise target (.5,−.5) vs prediction (.4,−.4) gives squared sum .02. Reconstructing clean x yields ((.7−.24)/.8,(−1.1+.24)/.8)=(.575,−1.075). Averaged per-coordinate MSE would use another constant factor. |
| diff-reverse-sampling — tldr L292, explain L297, Stepping backward from pure noise L298, figure/accessible description L309, Why we still add noise while denoising L338, Slow sampling with many steps L342, worked L345, Python L362 | With beta .36 and cumulative retention .36, β/sqrt(1−αbar)=.45; the specified vector and predicted noise give mean (.5,−1), then adding (.3,−.3) yields (.8,−1.3), as printed by the code. Last step suppresses new noise. The stated reverse variance is one fixed choice. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
