# Maximum likelihood

[Goodfellow, Bengio and Courville, §§5.4–5.5, estimators and maximum likelihood](https://www.deeplearningbook.org/contents/ml.html)

| Passage and checked fields | Verification |
|---|---|
| mle-score-guess — tldr L28, explain L32, Three flips of a bent coin L33, The chance of the whole sequence L39, figure/accessible description L48, The best guess L53, worked L60 | For the ordered HHT record likelihood is p²(1−p), maximised at 2/3 with value 4/27. Endpoints have zero likelihood. |
| mle-logs — tldr L87, explain L91, Many flips make tiny numbers L92, Logs turn products into sums L102, The same best guess L114, figure/accessible description L119, worked L125 | Taking log preserves the maximizer. The interior score (h−np)/(p(1−p)) yields h/n; all-head or all-tail data place the optimum at the boundary. |
| mle-gauss-centre — tldr L159, explain L163, Response times around one mean L164, Likelihood from heights L168, figure/accessible description L177, Taking logs gives squared distances L182, worked L190 | For readings 98,101,104 the sum-of-squares derivative is 6μ−606. The fixed-variance Gaussian likelihood peaks at 101. |
| mle-mse — tldr L218, explain L222, From one centre to many predictions L223, The same steps with new centres L231, figure/accessible description L241, When squared error misleads L244, worked L248 | Under independent constant-variance Gaussian residuals negative log-likelihood differs from scaled SSE by a constant. SSEs 6 and 12 give MSEs 1.5 and 3. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L273 | mle-score-guess, mle-gauss-centre | For ordered HHT the mass is p²(1−p), while continuous Gaussian readings contribute density values, potentially greater than one. |
| Bullet 2, L274 | mle-logs | The natural log is increasing on positive reals; multiplying likelihood factors becomes adding terms with the same maximizer. |
| Bullet 3, L275 | mle-gauss-centre | Taking logs of the fixed-scale Gaussian density leaves a parameter-independent constant minus the sum of squared distances divided by 2σ². |
| Bullet 4, L276 | mle-mse | On a fixed sample and common variance, SSE, MSE and negative log-likelihood preserve ranking. Rounded observations instead require interval mass. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/maximum-likelihood.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Independent observation likelihoods multiply, hence positive likelihoods have additive logs. For known common Gaussian variance the negative log likelihood is an additive constant plus scaled squared error.

- Opening L21 (“Maximum likelihood is a way to choose a model's…”) → mle-score-guess, L35 (“The likelihood of a guess is its score for the data we saw. For…”).
- Opening L23 (“We can use the score to estimate a coin's…”) → mle-score-guess, L37 (“A bent coin lands heads with an unknown probability p . We flip…”).
- Recap L8, probability-basics. Expectation is Σpᵢxᵢ for a finite distribution. For a fair die P(even)=1/2 and P(6|even)=1/3, illustrating restriction of the denominator. [Prerequisite lesson](../../../content/lessons/probability-basics.yaml).
- Recap L12, gaussian-distribution. A Gaussian density integrates to one. Its height need not be ≤1, and mass in an interval is an integral. Center μ and positive scale σ determine its symmetric shape. [Prerequisite lesson](../../../content/lessons/gaussian-distribution.yaml).
- Recap L16, derivatives. At an interior differentiable local peak both one-sided difference quotients must approach the same value, zero. At an endpoint this inference fails. [Prerequisite lesson](../../../content/lessons/derivatives.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mle-score-guess | L29 → L35, L30 → L41, L31 → L37 | L48, The horizontal axis shows guesses p from 0 to 1. The curve gives the… (visible labels include 0.05, 0.9, best: 4/27 ≈ 0.148) |
| mle-logs | L88 → L100, L89 → L104, L90 → L122 | L119, The upper graph shows the likelihood of heads, heads, tails. It is… (visible labels include 0, 2/3, top: ln 0.148 ≈ −1.91) |
| mle-gauss-centre | L160 → L172, L161 → L189, L162 → L205 | L177, Black dots mark the response times of 98, 101 and 104 milliseconds on… (visible labels include 92, 0.065, black: readings) |
| mle-mse | L219 → L225, L220 → L225, L221 → L235 | L241, The four requests are arranged left to right, and height shows time… (visible labels include 0, request 2, orange ring: model A’s…) |
