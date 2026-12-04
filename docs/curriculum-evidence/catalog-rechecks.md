# Independent rechecks of corrected catalog claims

| Catalog location | Independent test or counterexample |
|---|---|
| classical-ml / what-is-ml, objective 2 | A fixed linear predictor computes weight × input + intercept, and a labeled house sale yields a prediction error and squared loss. This describes the learner task independently of any particular week or schedule. |
| classical-ml / knn, objective 2 | Appending 100 all-zero coordinates to every point leaves all Euclidean distances and neighbor rankings unchanged. Added noisy coordinates can change the rankings. High dimension alone does not force a loss of accuracy. |
| math / dot-product, description | For u=(3,0) and v=(2,1), u·v=6, while v's signed projected length along u is 2. In general the signed length is (u·v)/‖u‖ for u nonzero. |
| math / gaussian-distribution, description | For independent identically distributed variables with finite nonzero variance, the standardized sum converges in distribution to a normal random variable. Repeating the same fair sign X instead gives sum nX, with two support points for every n. Approximation needs conditions. |
| math / maximum-likelihood, description | For X distributed uniformly on [0,θ], θ>0, every exact continuous observation has probability zero. Its density 1/θ inside the interval depends on θ. Maximizing observed density is meaningful in this example. |
| math / information-theory, description and objective 2 | On a positive label, forecasting probability 0.25 gives log loss −ln(0.25), but squared probability error is (1−0.25)². Classification admits both scoring rules. With finite entropy, subtracting entropy from cross-entropy yields KL. |
| math / descriptive-statistics, objective 2 | In independent groups of size two, observing rates 1/2 and 2/2 has positive probability even when both populations have success probability 1/2. The observed difference does not establish a real population difference. |
| deep-learning / autoencoders, description | An encoder maps an observation x to z, a learned transition can map (z,a) to the next latent state, and a policy π(a given z) outputs action probabilities. These prediction targets are distinct. |
| transformers / positional-encoding, objective 1 | For a row permutation P, the scores of unmasked content-only self-attention transform as P QKᵀ Pᵀ. Row softmax respects that permutation, so multiplying by PV gives the permuted outputs. A causal triangular mask generally does not commute with P. |
| transformers / mixture-of-experts, description and objective 2 | The counterexample, routing cost and original paper are recorded in [the lesson review](lessons/mixture-of-experts.md). |
