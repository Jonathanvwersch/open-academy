# LoRA

Reviewed four steps and rendered the three embedded SVGs with their accessibility descriptions. Primary reference is the assigned v2 paper.

| Passage | Occurrences and checks |
| --- | --- |
| LORA-L01, Hu et al. §4.1 Eq. 3 p. 4 | Objective, recaps, introduction, lora-frozen-change.tldr, explain “Full fine-tuning trains the base weights”, “Keep W and learn only the change”, “The same answer as changing W”, worked 1–4, first SVG and summary. Distributivity yields (W+ΔW)x=Wx+ΔWx. With x=(1,0,2) the two branches give (3,0) and (0,3), adding to (3,3), just as the figure shows. An unrestricted dense delta can represent any same-shaped change; LoRA adds a rank constraint. [Paper](https://arxiv.org/pdf/2106.09685v2#page=4) |
| LORA-L02, §4.1 Eq. 3 | lora-two-thin-matrices.tldr, explain “One column times one row”, “Using more columns and rows”, “Never building the grid”, worked 1–4, SVG 2 and summary. For B=(1,2,0,−1) and A=(2,1,0,1), the four drawn rows are A,2A,0,−A. Ax=3 on the specified input, hence (BA)x=B(Ax)=(3,6,0,−3). Every column of BA lies in B's column span, so rank≤r. A has shape r×k and B d×r, permitting associative multiplication without materializing the d×k product. [Paper](https://arxiv.org/pdf/2106.09685v2#page=4) |
| LORA-L03, §§4.2, 5.5, 7.2, Tables 4 and 6 | lora-count-savings.tldr, explain “Counting the numbers to train”, “Why fewer trained numbers saves memory”, “When a low-rank change is enough”, worked 1–4 and summary. Parameter count r(d+k) equals 8r for the 4×4 toy, giving a tie at r=2. Rank eight on each of 64 square 4096 projections gives 65,536 per projection and 4,194,304 total, or .05992% of seven billion. Low-rank approximation quality depends on the singular-value tail. In the paper the reported memory reduction is 1.2 TB to 350 GB in a specific GPT-3 configuration. No guarantee that every task has small intrinsic rank. [Practical benefits](https://arxiv.org/pdf/2106.09685v2#page=5) · [Rank sweep](https://arxiv.org/pdf/2106.09685v2#page=10) |
| LORA-L04, §§4.1–4.2 pp. 4–5 | lora-merge.tldr, explain “Starting from no change”, “Merging the change into W”, “One frozen model, many tasks”, worked 1–4, last SVG and summary/Next. With zero B and random A, update starts at zero but the B derivative can be nonzero. Initializing both factors to zero makes their product derivatives vanish. The paper scales by α/r, which can be absorbed into a factor. Merge keeps the same inference matrix shape. B=(1,2), A=(1,1,0) yield rows (1,1,0),(2,2,0); the merged matrix outputs (4,2), matching (3,0)+(1,2). The rendered figure distinguishes fixed and trained matrices and depicts one matrix after merging. Reward-models follows in the course. [Paper](https://arxiv.org/pdf/2106.09685v2#page=4) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L316 | lora-frozen-change | Distributivity gives (W+ΔW)x=Wx+ΔWx with frozen W. |
| Bullet 2, L317 | lora-two-thin-matrices | Every output of BA lies in the column span of d×r matrix B, so rank cannot exceed r. |
| Bullet 3, L318 | lora-count-savings | Factors hold dr+rk parameters; r comparable to the original dimensions need not save trainable scalars. |
| Bullet 4, L319 | lora-merge | With B=0 the initial update vanishes. Merging a fixed adapter replaces two forward branches with one updated matrix. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/lora.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With A of shape r×n and B of shape m×r, BA has rank at most r and mr+rn trainable entries. A frozen base plus BA can have higher rank than the update.

- Opening L17 (“LoRA, short for low-rank adaptation, adapts a…”) → lora-two-thin-matrices, L134 (“LoRA freezes a weight matrix W with d rows and k columns, and…”).
- Opening L19 (“Full fine-tuning updates the base weights. If…”) → lora-count-savings, L183 (“Fine-tuning a d\times k matrix directly trains all dk of its…”).
- Recap L7, sft. With response-only loss, prompt tokens enter the conditioning context but only labeled response predictions contribute directly to the objective. [Prerequisite lesson](../../../content/lessons/sft.yaml).
- Recap L9, eigen-svd. Discarding all but the top singular direction of diag(4,.1) gives diag(4,0) with spectral error .1. Comparable singular values can make a low-rank approximation poor. [Prerequisite lesson](../../../content/lessons/eigen-svd.yaml).
- Recap L11, gradient-descent. A frozen parameter can participate in derivatives for earlier trainable parameters while being excluded from the optimizer update. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).
- Recap L13, backpropagation. For h=wx and L=h², a reverse pass multiplies the arriving slope 2h by local slopes x or w. If w occurs twice its separate contributions add. [Prerequisite lesson](../../../content/lessons/backpropagation.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| lora-frozen-change | L25 → L31, L26 → L39, L27 → L65 | L42, The input x = (1, 0, 2) goes two ways. Along the top it is multiplied… (visible labels include x = (1, 0, 2), trained, h = (3, 3)) |
| lora-two-thin-matrices | L102 → L134, L103 → L108, L104 → L144 | L113, Multiply each entry of column B, (1, 2, 0, minus 1), by each entry of… (visible labels include 2, 2, cell = entry of B ×…) |
| lora-count-savings | L177 → L213, L178 → L196, L179 → L200 | No embedded SVG |
| lora-merge | L235 → L241, L236 → L241, L237 → L288 | L268, Left, during training: the frozen grey matrix W plus the trained… (visible labels include during training, trained, one matrix, same cost to…) |
