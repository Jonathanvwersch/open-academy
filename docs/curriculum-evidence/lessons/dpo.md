# Direct preference optimization

| Passage | Occurrence in dpo.yaml | Evidence and scope |
|---|---|---|
| DPO-L1 | objective, recap, where_this_fits, dpo-best-policy.tldr/explain/worked, summary 1 | §4 Eqs. 4–5 and App. A.1 give the normalized exponential tilt for positive beta and finite partition function, limited to reference support. Rewriting the objective as beta times log Z minus beta times forward KL proves optimality. With rewards 2 and 1 and equal reference the optimum is (0.731059,0.268941), with objective 1.620115, exceeding 1.5 at reference and 1.306853 at always-blue. The first rendered SVG's bars and accessible labels agree. [Rafailov et al.](https://arxiv.org/pdf/2305.18290) |
| DPO-L2 | dpo-loss.tldr/explain/worked, summary 2 | §4 Eqs. 5–7 subtract the prompt-only constant in a Bradley–Terry comparison. Differences (−8+9)−(−11+10)=2, beta 0.5 gives margin 1 and loss ln(1+exp(−1))=0.313262. Identical policies yield ln 2. |
| DPO-L3 | dpo-gradient.tldr/explain/worked, slope table, summary 3 | §4 following Eq. 7. Differentiating the scalar loss with respect to winner/loser log-probabilities gives ∓beta/(1+exp(z)). At beta=0.5, z=1 the values are ∓0.134471. At zero they are ∓0.25. Shared parameters couple absolute probabilities, so simultaneous decreases can increase the margin. |
| DPO-L4 | dpo-vs-rlhf.tldr/explain/worked, process comparison table, summary 4 | §3, Fig. 1 and §4 contrast original offline DPO with reward-model PPO. The second rendered diagram and description correctly distinguish rollout loop, fixed pairs and fixed reference. Frozen reference scores can be cached. Unseen-response allocation is a construction: both distributions sum to one, winner/rejected ratios to reference are 0.5/0.25, giving margin ln 2 and loss ln 1.5. The numbers illustrate ambiguous quality of an uncovered response; they do not assert that DPO always redistributes mass this way. [Rafailov et al.](https://arxiv.org/pdf/2305.18290) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/dpo.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. The preference loss compares chosen/rejected log odds under the policy relative to their odds under a reference. Equal odds changes leave the pair score unchanged.

- Opening L11 (“Direct preference optimisation (DPO) is a way…”) → dpo-vs-rlhf, L246 (“DPO and the PPO-based RLHF pipeline we studied start from the…”).
- Opening L13 (“In the PPO-based RLHF pipeline, preference…”) → dpo-vs-rlhf, L246 (“DPO and the PPO-based RLHF pipeline we studied start from the…”).
- Recap L7, rlhf. A sampled KL penalty uses a policy/reference log probability difference for the generated tokens. Its expectation under the current policy gives a KL, while individual terms can be negative. [Prerequisite lesson](../../../content/lessons/rlhf.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| dpo-best-policy | L19 → L41, L20 → L29, L21 → L37 | L44, A bar chart of two replies to one prompt. The reference model gives… (visible labels include 0, 0.5, best policy, β = 1) |
| dpo-loss | L115 → L128, L116 → L128, L117 → L132 | No embedded SVG |
| dpo-gradient | L181 → L214, L182 → L196, L183 → L212 | No embedded SVG |
| dpo-vs-rlhf | L240 → L246, L241 → L246, L242 → L301 | L249, Two training processes. PPO-based RLHF: preference pairs train a… (visible labels include RLHF with PPO, PPO update, frozen reference) |
