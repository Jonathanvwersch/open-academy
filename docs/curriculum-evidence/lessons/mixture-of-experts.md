# Mixture of experts

Rendered and inspected the three figures, including their labels and descriptions.

| Passage | Occurrences and checks |
| --- | --- |
| MOE-L01, Shazeer et al. §2, Eqs. 1–4 and Switch Transformer §2.1 | Objective, recaps, introduction, moe-choose.tldr, explain “A router scores the experts” and “Keep the highest-scoring experts”, worked 1–4, SVG 1, summary 1. Multiplying the specified router by (1,0) yields (1,1,0,0). The larger softmax entries are e/(2e+2)=.36553, smaller 1/(2e+2)=.13447. Renormalizing the two selected weights gives .5 and .5, hence output (1,2). Only the two orange branches carry outputs, agreeing with figure text. Renormalized top-one gives a constant one for fixed choice, whereas Switch uses its unrenormalized selected probability, which can carry prediction-loss gradients. [Sparse MoE](https://arxiv.org/pdf/1701.06538#page=3) · [Switch](https://arxiv.org/pdf/2101.03961#page=5) |
| MOE-L02, Switch §§2.1–2.2 | moe-count.tldr, explain “Parameters we store and use”, “Count one expert first”, “Limitations”, worked 1–4 and summary 2–3. A biased d→m→d expert uses 2dm+m+d=17 here. Four router rows with two columns add eight weights. Total storage is 76, active parameters are 25/42/76 for k=1/2/4. SVG 2 highlights two orange expert boxes but counts all four in storage. These are parameter counts, not runtime ratios; routing, communication and other blocks also matter. [Switch](https://arxiv.org/pdf/2101.03961#page=6) |
| MOE-L03, Switch §2.2 Eqs. 4–6, p. 7 | moe-balance.tldr, explain “When most tokens pick one expert”, “A penalty for uneven routing”, “Limitations”, worked 1–5, SVG 3 and summary 4/Next. For top-one the count fractions f and pre-selection mean probabilities P each sum to one. Balanced assignments give nΣ(1/n)P=1 regardless of P. The balanced example gives (2,2) tokens, collapse gives (4,0); bar lengths reflect these counts. Collapsed f=(1,0), P=(.9,.1) yields 1.8. With main loss 2 and α=.05 the totals are 2.05 and 2.09. A near-even probability vector can still produce all picks for expert one. Holding f fixed, transfer from higher to lower f reduces the weighted sum. Pretraining follows this lesson. [Paper](https://arxiv.org/pdf/2101.03961#page=7) |

Independent correction check of the lesson objective, catalog description and second objective, and moe-balance-basics option b feedback. In DeepSeek-V3 §4.5.2 the authors explicitly removed all auxiliary losses for the comparison at both scales; the main production model's complementary sequence loss in §2.1.2 is a different experiment. The ablations are a counterexample to requiring an auxiliary loss. With E experts of hidden input width d, scoring all experts by a dense router costs O(Ed) even at fixed top-k, so more stored experts need not leave compute per token unchanged. The revised teaching claim describes the loss as one way to encourage balance. [DeepSeek-V3 report, §§2.1.2 and 4.5.2, Table 5](https://arxiv.org/html/2412.19437v2#S4.SS5.SSS2)

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/mixture-of-experts.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Selecting two of eight expert MLPs per token invokes two expert computations while all eight sets of parameters still occupy storage.

- Opening L13 (“A mixture of experts is a layer with several…”) → moe-balance, L169 (“Big models can spread experts over several GPUs, processors that…”).
- Opening L15 (“Language models predict the next token: the…”) → moe-count, L96 (“We ran two of four experts for “cat.” Why count what we store…”).
- Recap L7, transformer-block. Self-attention mixes allowed positions. The MLP applies the same operation independently at each position; residual additions require compatible widths. [Prerequisite lesson](../../../content/lessons/transformer-block.yaml).
- Recap L9, classification-softmax. Scores (0,0) give (.5,.5). Adding the same shift cancels in normalization. The correct-class cross-entropy is −log p_y. [Prerequisite lesson](../../../content/lessons/classification-softmax.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| moe-choose | L21 → L27, L22 → L27, L23 → L27 | L32, The cat token vector (1,0) enters a router. Scores for experts 1… (visible labels include cat: x = (1,0), (0,4), combined output: (1,2)) |
| moe-count | L90 → L147, L91 → L98, L92 → L130 | L103, Four equal expert boxes contain 17 parameters each. Experts 1 and 2… (visible labels include router: 8, always used, expert 3, used: 2 × 17 + 8 = 42) |
| moe-balance | L161 → L167, L162 → L185, L163 → L209 | L172, Top-1 routing of four tokens to two experts. Balanced assignment… (visible labels include Balanced, Collapsed, 0 tokens) |
