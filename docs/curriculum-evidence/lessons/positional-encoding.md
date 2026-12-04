# Positional encoding

All four embedded SVGs were rendered and inspected with their accessibility descriptions. The order argument assumes full self-attention, shared projections and no other position-dependent rules.

| Passage | Occurrences and checks |
| --- | --- |
| PE-L01, Vaswani §§3.2.1, 3.5, Eq. 1 and position discussion | Objective, recaps 1–2, introduction, pe-reordering.tldr, explain “Two words in two orders” and “Why scores stay the same”, worked 1–2, SVG 1 and summary 1. For permutation P, replacing Q,K,V by PQ,PK,PV gives scores PSPᵀ; row softmax permutes rows and columns the same way. Multiplying by PV gives P times the old output. Thus individual token outputs retain content and change slots. Cat gives .25(4,0)+.75(0,4)=(1,3) in either order. The rendered graphic correctly moves output labels with their tokens. [Paper](https://arxiv.org/pdf/1706.03762v7#page=6) |
| PE-L02, §3.5 p. 6, §6.2 Table 3(E) | pe-add-position.tldr, explain “Give each slot its own numbers”, “Two ways to choose position vectors”, “Limitations”, worked 1–3, SVGs 2 and 3, summary 2 and 4. Additive position and token vectors share width. Sums before reordering are (3,0),(0,3); after reordering (1,2),(2,1). With identity query projection the cat query changes. Different pairs can sum to (2,1), making the source pair unrecoverable from that sum. The table graphic labels precisely those original sums. Sine/cosine coordinates in the toy quarter-turn circle repeat after four increments; the slower period-eight pair has opposite values in slots 1 and 5. Circle markers lie 75 SVG units right, up, left and down from the origin, with inverted screen-y accounting for direction. Fixed waves can be evaluated beyond training; the paper describes extrapolation as a motivation. [Paper](https://arxiv.org/pdf/1706.03762v7#page=6) |
| PE-L03, Su et al. §3.2, 2-D and generalized rotation derivation | pe-rotate-position.tldr, explain “Rotate vectors before comparing them”, “Compare neighboring words”, “Limitations”, worked 1–3, SVG 4, summary 3–4 and Next. For fixed content, (R_t q)ᵀ(R_j k)=qᵀR_(j−t)k. Each pair can use a different frequency; the corresponding Q and K pair use the same frequency. Dot products in the example are 0,0,−1 before scaling; doubling the first vector gives −2. Rotations preserve length. The figure's three arrows run exactly 100 drawing units from the same origin, right, up and left. The period-four toy repeats, while a slower component can distinguish repeated gaps. Softmax of a finite negative score remains positive. Relative sensitivity alone gives no guarantee of quality at longer lengths. Transformer-block is the next course topic. [RoFormer](https://arxiv.org/pdf/2104.09864#page=4) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/positional-encoding.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. An additive position vector makes equal token embeddings differ by position before attention. Other positional methods can apply position effects elsewhere.

- Opening L13 (“Positional encoding gives attention information…”) → pe-reordering, L27 (“Can attention tell which word comes before “cat”? We'll use “the…”).
- Opening L15 (“We'll follow a rearranged token's output, then…”) → pe-add-position, L94 (“An additive positional encoding adds a position vector p_t to…”).
- Recap L7, attention. With one query and two allowed keys, equal scores give weights 1/2 each. Unequal scores weight values by exp(score) over the row sum. Q,K,V have distinct learned roles. [Prerequisite lesson](../../../content/lessons/attention.yaml).
- Recap L9, embeddings. One-hot (0,1,0) times a three-row embedding table selects exactly row 2. Reusing a token ID selects the same input row until context enters. [Prerequisite lesson](../../../content/lessons/embeddings.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pe-reordering | L21 → L27, L22 → L47, L23 → L27 | L34, Without position information, inputs the then cat give outputs o-the… (visible labels include Input order, o-cat, o-the) |
| pe-add-position | L76 → L94, L77 → L102, L78 → L139 | L87, Slot 1 adds embedding (2,0) to position (1,0), giving (3,0). Slot 2… (visible labels include Slot, =, (0, 3)); L105, A circle of radius 1 centered at the origin. At zero turn the point… (visible labels include Zero: (1, 0), Half: (-1, 0), Three quarters: (0, -1)) |
| pe-rotate-position | L156 → L162, L157 → L162, L158 → L186 | L169, Equal-length vectors from (0,0): slot 1 points right to (1,0), slot 2… (visible labels include Slot 2: (0, 1), Slot 1: (1, 0), Slot 3: (-1, 0), (0, 0)) |
