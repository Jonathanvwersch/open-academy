# Mechanistic interpretability

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| INTERP-L1 | objective, recap, where_this_fits, interp-head-write.tldr/explain/worked, summary | Elhage et al., “One-Layer Attention-Only Transformers,” QK/OV decomposition: one circuit determines attention, the other the effect of copying a source. Linearity of the head's output map allows applying it before the weighted sum. At the chosen destination 0.75(4,0)+0.25(0,−4)=(3,−1). Checked first rendered SVG and accessible description. A high weight on a zero vector contributes zero. [Elhage et al.](https://transformer-circuits.pub/2021/framework/index.html) |
| INTERP-L2 | interp-read-score.tldr/explain/worked, summary | The same source's direct path and head-specific paths add in the simplified residual stream. Input (1,2) plus head (3,−1) gives (4,1). Dotting with (1,1) yields 5, split as input 3 and head 2. For (−1,1) the head adds −4. Second rendered SVG and description agree. Exact attribution here assumes linear readout, no normalization, hidden layers or biases between addition and readout. |
| INTERP-L3 | interp-test-head.tldr/explain/worked, ablation code, summary | Under “Checking the Mechanistic Theory” Elhage et al. use targeted ablations. In the toy model, holding prompt and readouts fixed and zeroing the head changes the France-vs-Spain logit difference from 8 to 2. Code returned 6 and third rendered SVG/description showed both runs. This is a causal effect for this intervention, input and metric. Establishing a mechanism in a larger model requires testing other inputs and accounting for downstream interactions or substitute paths. [Elhage et al.](https://transformer-circuits.pub/2021/framework/index.html) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L228 | interp-head-write | Holding the attention weights fixed while changing a source write vector changes the output, as the weighted-sum equation predicts. |
| Bullet 2, L229 | interp-read-score | Linearity gives u·(x+h)=u·x+u·h. A downstream nonlinearity would require a different direct attribution. |
| Bullet 3, L230 | interp-test-head | Comparing each candidate logit gap with h present versus h=0 identifies a causal intervention on this fixed input and readout. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/interpretability.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Ablating a component and measuring a changed logit tests an intervention on that input. Correlated activation or a large attention weight alone does not establish necessity.

- Opening L12 (“Mechanistic interpretability is the study of…”) → interp-head-write, L28 (“Mechanistic interpretability traces both parts of the…”).
- Opening L14 (“To see how we can investigate that question,…”) → interp-read-score, L89 (“The residual stream carries each token's vector through the…”).
- Recap L6, transformer-block. Self-attention mixes allowed positions. The MLP applies the same operation independently at each position; residual additions require compatible widths. [Prerequisite lesson](../../../content/lessons/transformer-block.yaml).
- Recap L8, attention. With one query and two allowed keys, equal scores give weights 1/2 each. Unequal scores weight values by exp(score) over the row sum. Q,K,V have distinct learned roles. [Prerequisite lesson](../../../content/lessons/attention.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| interp-head-write | L20 → L26, L21 → L28, L22 → L54 | L41, “Paris” has weight 0.75 and write vector (4, 0). “in” has weight 0.25… (visible labels include Paris, ×, Head output: (3, −1)) |
| interp-read-score | L83 → L126, L84 → L91, L85 → L114 | L94, The input token vector (1, 2) and the head output (3, −1) add to (4,… (visible labels include Input: (1, 2), +, Dot with (1, 1) for…) |
| interp-test-head | L149 → L155, L150 → L182, L151 → L182 | L166, Both runs use input vector (1, 2) and the same score vectors: (1, 1)… (visible labels include Original run, + (0, 0), Gap: 2) |
