# Maximum likelihood

[Goodfellow, Bengio and Courville, §§5.4–5.5, estimators and maximum likelihood](https://www.deeplearningbook.org/contents/ml.html)

| Passage and checked fields | Verification |
|---|---|
| mle-score-guess — tldr L28, explain L32, Three flips of a bent coin L33, The chance of the whole sequence L39, figure/accessible description L48, The best guess L53, worked L60 | For the ordered HHT record likelihood is p²(1−p), maximised at 2/3 with value 4/27. Endpoints have zero likelihood. |
| mle-logs — tldr L87, explain L91, Many flips make tiny numbers L92, Logs turn products into sums L102, The same best guess L114, figure/accessible description L119, worked L125 | Taking log preserves the maximizer. The interior score (h−np)/(p(1−p)) yields h/n; all-head or all-tail data place the optimum at the boundary. |
| mle-gauss-centre — tldr L159, explain L163, Response times around one mean L164, Likelihood from heights L168, figure/accessible description L177, Taking logs gives squared distances L182, worked L190 | For readings 98,101,104 the sum-of-squares derivative is 6μ−606. The fixed-variance Gaussian likelihood peaks at 101. |
| mle-mse — tldr L218, explain L222, From one centre to many predictions L223, The same steps with new centres L231, figure/accessible description L241, When squared error misleads L244, worked L248 | Under independent constant-variance Gaussian residuals negative log-likelihood differs from scaled SSE by a constant. SSEs 6 and 12 give MSEs 1.5 and 3. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
