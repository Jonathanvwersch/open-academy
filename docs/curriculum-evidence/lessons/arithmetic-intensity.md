# Arithmetic intensity

[Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102) “Memory costs” and “Compute costs”, with [NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/) for the rounded SXM peaks.

| Passage and checked fields | Verification |
|---|---|
| ai-count-work-bytes — tldr L22, explain L26, Follow the numbers through a product L27, figure/accessible description L36, Count the operations and transfers L50, worked L65 | Counting a multiply-add as two gives 2×2×2×2=16 FLOPs; ideal traffic reads two 8-byte matrices and writes one, 24 bytes, giving 2/3 FLOPs per byte. |
| ai-speed-limits — tldr L90, explain L94, Two limits on speed L95, figure/accessible description L102, Find the maximum possible rate L116, Limitations L128, worked L131 | Toy roofline min(120,20I) has knee I=6. At intensities 3 and 12, maximum rates are 60 and 120. Additional overhead can lower attainable throughput. |
| ai-weight-reuse — tldr L157, explain L161, Use each weight read for several rows L162, figure/accessible description L171, Count the shared read L181, Compare with the H100 L196, Limitations L208, worked L211 | For m input rows, width d and 2-byte elements, ideal intensity 2md²/[2(d²+2md)]=md/(d+2m). With 512,4096 this is 409.6 versus device knee about 299. Multiple reads and other kernels can change the actual limit. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L233 | ai-count-work-bytes | Count mkn multiply-adds, conventionally two operations each. Read both input matrices once and write the output once to obtain the byte estimate. |
| Bullet 2, L234 | ai-speed-limits | Both compute and transfer time bound elapsed time from below; dividing work by the larger lower bound gives the smaller rate ceiling. |
| Bullet 3, L235 | ai-weight-reuse | More rows amortize a shared weight read. Output and activation traffic still grow, so ideal reuse alone does not predict measured time. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/arithmetic-intensity.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. F FLOPs and B bytes take at least max(F/P,B/W) seconds under peak compute P and bandwidth W. Comparing F/B with P/W identifies the idealized bottleneck.

- Opening L12 (“Arithmetic intensity measures the calculation…”) → ai-count-work-bytes, L60 (“D counts bytes moved between GPU memory and its computing units.…”).
- Opening L14 (“We'll follow a chat assistant running Llama 3…”) → ai-count-work-bytes, L29 (“The assistant describes each token using a row of numbers, and…”).
- Opening L16 (“Prefill processes the prompt's tokens together.…”) → ai-weight-reuse, L166 (“A batch size , B , counts sequences processed together. Decode…”).
- Recap L6, matrices. An m×n matrix acts on n components to produce m row dot products. Multiplying a batch by a weight matrix reuses its columns for all examples. [Prerequisite lesson](../../../content/lessons/matrices.yaml).
- Recap L8, prefill-decode. All prompt positions are known during prefill. In ordinary autoregressive decoding the next sampled token must be available before the following position can use it. [Prerequisite lesson](../../../content/lessons/prefill-decode.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ai-count-work-bytes | L23 → L29, L24 → L60, L25 → L60 | L36, Two 2 by 2 input matrices, 8 bytes each, are read from GPU memory… (visible labels include input 1: 2 × 2, fast storage, write 8 bytes) |
| ai-speed-limits | L91 → L97, L92 → L99, L93 → L118 | L102, Toy roofline: intensity on the horizontal axis, FLOP/s on the… (visible labels include rate (FLOP/s), 3, intensity (FLOPs per…) |
| ai-weight-reuse | L158 → L210, L159 → L204, L160 → L210 | L171, One weight matrix read is shared by two token rows. Input row 1 times… (visible labels include weight blocks, input row 2 × weights, output row 2) |
