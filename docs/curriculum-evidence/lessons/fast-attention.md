# FlashAttention

[Dao et al., §§2–3, Algorithms 1–2 and Theorem 2](https://arxiv.org/pdf/2205.14135) · [NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/)

| Passage and checked fields | Verification |
|---|---|
| fa-standard-traffic — tldr L25, explain L29, Attention as three kernels L30, figure/accessible description L39, Counting the numbers moved L66, Longer prompts stay memory-bound L74, worked L88 | Three-kernel square attention model moves 4×Td×b plus 4×T²×b=9.024 MB at T=1000,d=128,b=2. Matmuls contribute 512M FLOPs, intensity 56.7 and minimum bandwidth time 2.69 μs. Counts assume dense unmasked work. |
| fa-fused-kernel — tldr L125, explain L129, One kernel for the whole calculation L130, Working in blocks L149, figure/accessible description L166, worked L197 | Fusing can avoid writing/reading full scores and weights. The compulsory input/output floor is 1.024 MB, an 8.8125× modeled traffic ratio, not an achieved speedup. Multiple on-chip tiles require reads beyond this floor. |
| fa-online-softmax — tldr L228, explain L232, Why softmax needs a total across blocks L233, Divide once at the end L237, Four keys in two blocks L247, figure/accessible description L252, worked L280 | For scores 0,0,1,1 and values 1,3,2,4, block sums give numerator 4+6e and denominator 2+2e; quotient 2.7311. Full normalization and online accumulation agree. |
| fa-running-max — tldr L311, explain L315, Big scores break the exponential L316, A running largest score L332, How blocking changes the traffic L351, worked L364 | When maximum rises by one, rescale previous accumulators by exp(−1). (4/e+6)/(2/e+2)=2.7311. Finite-precision rounding can differ. Worked 4.608 MB reread estimate gives 111.1 FLOPs/byte, with static head width and quadratic math. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L393 | fa-standard-traffic | Two intermediate T×T arrays read and written once contribute 4T² transfers, in addition to the four T×d arrays in the stated model. |
| Bullet 2, L394 | fa-fused-kernel | Each original input and required output must reach or leave the chip under the traffic model. Additional tile rereads lower attainable intensity. |
| Bullet 3, L395 | fa-online-softmax | The running sums accumulate the numerator and normalizer of the same softmax expression, so division recovers the ordinary weighted average in exact arithmetic. |
| Bullet 4, L396 | fa-running-max | If the max rises by Δ, every earlier rescaled exponential needs multiplication by exp(−Δ), for both accumulators. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/fast-attention.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Blocking changes transfers of score and partial-output data. Under dense exact attention each permitted query–key pair still contributes, and normalization must remain global within the query row.

- Opening L17 (“FlashAttention uses one GPU program that…”) → fa-running-max, L365 (“Let's run the four keys again, with scores 0 , 0 , 1 and 1 and…”).
- Opening L19 (“A GPU can reach the data in its small on-chip…”) → fa-standard-traffic, L34 (“A kernel is a program the GPU runs across many compute units.…”).
- Recap L7, attention. With one query and two allowed keys, equal scores give weights 1/2 each. Unequal scores weight values by exp(score) over the row sum. Q,K,V have distinct learned roles. [Prerequisite lesson](../../../content/lessons/attention.yaml).
- Recap L9, arithmetic-intensity. F FLOPs and B bytes take at least max(F/P,B/W) seconds under peak compute P and bandwidth W. Comparing F/B with P/W identifies the idealized bottleneck. [Prerequisite lesson](../../../content/lessons/arithmetic-intensity.yaml).
- Recap L11, gpu-inference-basics. HBM holds large tensors. Blocks of keys, values and scores can fit in much smaller on-chip storage. Every read that crosses HBM counts against bandwidth. [Prerequisite lesson](../../../content/lessons/gpu-inference-basics.yaml).
- Recap L13, prefill-decode. Subtracting m=max scores multiplies all exponentials by exp(−m); this common factor cancels in the normalized softmax. [Prerequisite lesson](../../../content/lessons/prefill-decode.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| fa-standard-traffic | L26 → L34, L27 → L87, L28 → L112 | L39, Standard attention for one head with 1,000 tokens and head size 128… (visible labels include read from HBM, S, 2 MB, 1 MB = 1,000,000 bytes) |
| fa-fused-kernel | L126 → L132, L127 → L151, L128 → L147 | L166, Left, the diagram shows four blocks of rows from each of the matrices… (visible labels include HBM, value block 2, written once) |
| fa-online-softmax | L229 → L291, L230 → L283, L231 → L281 | L252, Four keys in two blocks. Block 1 has scores 0 and 0 with values 1 and… (visible labels include block 1, score 1, output u / ℓ ≈ 2.73) |
| fa-running-max | L312 → L318, L313 → L330, L314 → L343 | No embedded SVG |
