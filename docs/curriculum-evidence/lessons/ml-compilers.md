# ML compilers

[Chen et al., TVM §§3–5](https://www.usenix.org/conference/osdi18/presentation/chen) · [Willsey et al., egg §§2–3](https://arxiv.org/pdf/2004.03082) · [NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/)

| Passage and checked fields | Verification |
|---|---|
| mlc-record-graph — tldr L23, explain L27, Running one operation at a time L28, Recording the graph first L34, Breaking big operations into small ones L40, figure/accessible description L45, worked L74 | Exp, reduce-sum, then division give approximately (1/6,2/6,3/6). In the specified separate-kernel execution the primitives write 3+1+3=7 numbers; a fusion can retain the intermediates for this small row. |
| mlc-fuse-elementwise — tldr L103, explain L107, Three kernels on one big tensor L108, figure/accessible description L115, What merging saves L140, What a compiler can merge L157, worked L162, Python L181 | On a 100 MB tensor three full reads/writes total 600 MB; fusion reduces this to 200 MB. At peak 3.35 TB/s modeled 179 vs 59.7 μs. The executable toy returned identical [9,25,49] and 18 vs 6 element transfers. |
| mlc-egraph — tldr L215, explain L219, Rewriting a graph L220, Getting stuck after one choice L233, Keeping every version L246, figure/accessible description L251, worked L279 | Under exact arithmetic, (a×2)/2 and a are equal. Given operation costs 2 and 4, original cost is 6; plain a has zero operation cost. Equivalence depends on arithmetic semantics, including finite-precision overflow. |
| mlc-autotune — tldr L318, explain L322, Many ways to run one kernel L323, Timing candidates on the real GPU L329, figure/accessible description L334, How close to the best possible L357, worked L367 | Candidate times 150,75,100 μs select tile 1024. At 200 MB/75 μs achieved modeled bandwidth is 2.67 TB/s ≈80% of peak. The times are examples, not a measured hardware benchmark. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
