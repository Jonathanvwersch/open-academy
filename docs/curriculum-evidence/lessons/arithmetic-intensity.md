# Arithmetic intensity

[Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102) “Memory costs” and “Compute costs”, with [NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/) for the rounded SXM peaks.

| Passage and checked fields | Verification |
|---|---|
| ai-count-work-bytes — tldr L22, explain L26, Follow the numbers through a product L27, figure/accessible description L36, Count the operations and transfers L50, worked L65 | Counting a multiply-add as two gives 2×2×2×2=16 FLOPs; ideal traffic reads two 8-byte matrices and writes one, 24 bytes, giving 2/3 FLOPs per byte. |
| ai-speed-limits — tldr L90, explain L94, Two limits on speed L95, figure/accessible description L102, Find the maximum possible rate L116, Limitations L128, worked L131 | Toy roofline min(120,20I) has knee I=6. At intensities 3 and 12, maximum rates are 60 and 120. Additional overhead can lower attainable throughput. |
| ai-weight-reuse — tldr L157, explain L161, Use each weight read for several rows L162, figure/accessible description L171, Count the shared read L181, Compare with the H100 L196, Limitations L208, worked L211 | For m input rows, width d and 2-byte elements, ideal intensity 2md²/[2(d²+2md)]=md/(d+2m). With 512,4096 this is 409.6 versus device knee about 299. Multiple reads and other kernels can change the actual limit. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
