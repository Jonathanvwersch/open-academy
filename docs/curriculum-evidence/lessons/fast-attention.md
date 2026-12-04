# FlashAttention

[Dao et al., §§2–3, Algorithms 1–2 and Theorem 2](https://arxiv.org/pdf/2205.14135) · [NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/)

| Passage and checked fields | Verification |
|---|---|
| fa-standard-traffic — tldr L25, explain L29, Attention as three kernels L30, figure/accessible description L39, Counting the numbers moved L66, Longer prompts stay memory-bound L74, worked L88 | Three-kernel square attention model moves 4×Td×b plus 4×T²×b=9.024 MB at T=1000,d=128,b=2. Matmuls contribute 512M FLOPs, intensity 56.7 and minimum bandwidth time 2.69 μs. Counts assume dense unmasked work. |
| fa-fused-kernel — tldr L125, explain L129, One kernel for the whole calculation L130, Working in blocks L149, figure/accessible description L166, worked L197 | Fusing can avoid writing/reading full scores and weights. The compulsory input/output floor is 1.024 MB, an 8.8125× modeled traffic ratio, not an achieved speedup. Multiple on-chip tiles require reads beyond this floor. |
| fa-online-softmax — tldr L228, explain L232, Why softmax needs a total across blocks L233, Divide once at the end L237, Four keys in two blocks L247, figure/accessible description L252, worked L280 | For scores 0,0,1,1 and values 1,3,2,4, block sums give numerator 4+6e and denominator 2+2e; quotient 2.7311. Full normalization and online accumulation agree. |
| fa-running-max — tldr L311, explain L315, Big scores break the exponential L316, A running largest score L332, How blocking changes the traffic L351, worked L364 | When maximum rises by one, rescale previous accumulators by exp(−1). (4/e+6)/(2/e+2)=2.7311. Finite-precision rounding can differ. Worked 4.608 MB reread estimate gives 111.1 FLOPs/byte, with static head width and quadratic math. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
