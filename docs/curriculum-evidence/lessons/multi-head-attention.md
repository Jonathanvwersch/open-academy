# Multi-head attention

All three inline figures were rendered and inspected against their accessibility descriptions and the calculations. All shapes below assume equal query, key and value width d/h, with h dividing d.

| Passage | Occurrences and checks |
| --- | --- |
| MHA-L01, Vaswani §3.2.1 Eq. 1 and §3.2.2 Fig. 2 pp. 4–5 | Objective, recaps, introduction, mha-heads.tldr, explain “Two heads reading the cat sat”, both key/value tables, “What each head computes”, worked 1–7 and summary 1–2. A projected column can use every input component. For the supplied queries, dot products are (0,2,0) and (0,0,2); key width two gives a nonzero score of √2. With u=1/(2+exp(√2))=.16357910, v=1−2u=.67284180, each row assigns v to its indicated token. Outputs are (2u,2v)=(.3271582,1.3456836) and (u+3v,u+v)=(2.1821045,.8364209). SVG 1 highlights cat and sat respectively, using heights 32.72 and 134.57 on a 200-unit scale. Rounded labels sum to .99, exact weights sum to 1. Linguistic roles in this toy are illustrative. [Paper](https://arxiv.org/pdf/1706.03762v7#page=4) |
| MHA-L02, §3.2.2, multi-head equation p. 5 | mha-combine.tldr, explain “Two outputs for one token”, “Write the outputs side by side, then mix them”, “The whole layer”, worked 1–4, summary 3. Multiplying concatenated row (a,b,c,d) by the provided matrix yields (a+c,b,b+c,d). The explicitly rounded inputs give (2.51,1.35,3.53,.84). SVG 2 preserves head order/color and shows correct mixed coordinates. Concatenation by itself only juxtaposes coordinates; the learned output projection can mix them. Averaging heads would produce two coordinates here. [Paper](https://arxiv.org/pdf/1706.03762v7#page=5) |
| MHA-L03, §§3.2.1–3.2.2 and Dao et al. Fig. 1 p. 2 | mha-shapes.tldr, explain “All tokens at once” steps 1–7, “One big matrix for all the heads”, “What more heads cost”, worked reshape/transpose and steps 1–6, SVG 3, summary 4 and Next. For T=3,d=4,h=2 the product for each head is (3×4)(4×2); scoring and mixing give (3×2)(2×3)=3×3 and (3×3)(3×2)=3×2. Joining and projecting yield 3×4. Figure boxes/arrows reproduce this order. Packing matrices accounts for four d×d arrays independent of h; at d=4 they contain 64 entries excluding biases. Each head receives token rows down its own column group, as illustrated by (1,3) and (2,4) after transposition. hT² is the size of the full head-first grid. Tiling permits exact attention without simultaneously storing it. In transformers-llms.yaml the next topic is positional-encoding. [Transformer](https://arxiv.org/pdf/1706.03762v7#page=5) · [FlashAttention](https://arxiv.org/pdf/2205.14135#page=2) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/multi-head-attention.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With width d=8 and h=2 uniform heads, each head uses d_k=4. Two distinct row normalizations precede concatenating outputs and mixing them with W_O.

- Opening L13 (“Multi-head attention runs several attention…”) → mha-combine, L183 (“Putting the steps together, multi-head attention gives token t…”).
- Opening L15 (“In "the cat sat", the model can use both who…”) → mha-heads, L111 (“So "sat" now has two outputs of width 2. Head 1's (0.33,1.35) is…”).
- Recap L7, attention. With one query and two allowed keys, equal scores give weights 1/2 each. Unequal scores weight values by exp(score) over the row sum. Q,K,V have distinct learned roles. [Prerequisite lesson](../../../content/lessons/attention.yaml).
- Recap L9, embeddings. One-hot (0,1,0) times a three-row embedding table selects exactly row 2. Reusing a token ID selects the same input row until context enters. [Prerequisite lesson](../../../content/lessons/embeddings.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mha-heads | L21 → L27, L22 → L27, L23 → L78 | L48, Two bar charts of the attention weights that the token sat gives to… (visible labels include head 1: weights from…, head 2: weights from…, sat) |
| mha-combine | L124 → L187, L125 → L207, L126 → L138 | L141, Joining the two head outputs for sat. Head 1 output (0.33, 1.35) in… (visible labels include head 1 output, 0.84, entries 1 and 3 mix both…) |
| mha-shapes | L219 → L229, L220 → L305, L221 → L299 | L247, Shapes through multi-head attention for 3 tokens, width 4 and 2… (visible labels include embeddings X, 3 × 2 each, 3 × 4) |
