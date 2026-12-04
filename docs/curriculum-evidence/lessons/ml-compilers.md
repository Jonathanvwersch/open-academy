# ML compilers

[Chen et al., TVM §§3–5](https://www.usenix.org/conference/osdi18/presentation/chen) · [Willsey et al., egg §§2–3](https://arxiv.org/pdf/2004.03082) · [NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/)

| Passage and checked fields | Verification |
|---|---|
| mlc-record-graph — tldr L23, explain L27, Running one operation at a time L28, Recording the graph first L34, Breaking big operations into small ones L40, figure/accessible description L45, worked L74 | Exp, reduce-sum, then division give approximately (1/6,2/6,3/6). In the specified separate-kernel execution the primitives write 3+1+3=7 numbers; a fusion can retain the intermediates for this small row. |
| mlc-fuse-elementwise — tldr L103, explain L107, Three kernels on one big tensor L108, figure/accessible description L115, What merging saves L140, What a compiler can merge L157, worked L162, Python L181 | On a 100 MB tensor three full reads/writes total 600 MB; fusion reduces this to 200 MB. At peak 3.35 TB/s modeled 179 vs 59.7 μs. The executable toy returned identical [9,25,49] and 18 vs 6 element transfers. |
| mlc-egraph — tldr L215, explain L219, Rewriting a graph L220, Getting stuck after one choice L233, Keeping every version L246, figure/accessible description L251, worked L279 | Under exact arithmetic, (a×2)/2 and a are equal. Given operation costs 2 and 4, original cost is 6; plain a has zero operation cost. Equivalence depends on arithmetic semantics, including finite-precision overflow. |
| mlc-autotune — tldr L318, explain L322, Many ways to run one kernel L323, Timing candidates on the real GPU L329, figure/accessible description L334, How close to the best possible L357, worked L367 | Candidate times 150,75,100 μs select tile 1024. At 200 MB/75 μs achieved modeled bandwidth is 2.67 TB/s ≈80% of peak. The times are examples, not a measured hardware benchmark. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L393 | mlc-record-graph | A recorded graph makes intermediate dependencies explicit. The example’s Python branch ends this traced region; this is a toy compiler policy. |
| Bullet 2, L394 | mlc-fuse-elementwise | Three eager read/write pairs on 100 MB yield 600 MB. A fused pair yields 200 MB in the one-pass model. |
| Bullet 3, L395 | mlc-egraph | Equalities add represented alternatives; extraction minimizes the assigned cost. Saturation or a resource limit ends rewriting, and rounding can invalidate algebraic rewrites. |
| Bullet 4, L396 | mlc-autotune | Among the tested times 75 μs is least. Peak bandwidth yields an optimistic lower bound because actual throughput can be smaller. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/ml-compilers.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Fusing an elementwise producer with its consumer can eliminate a materialized intermediate; numerical equivalence needs the operation semantics and finite-precision assumptions actually used.

- Opening L15 (“An ML compiler is a program that takes a model…”) → mlc-record-graph, L73 (“A compiler can generate kernels for supported primitives. That…”).
- Opening L17 (“Why do we need one? Separate GPU programs on…”) → mlc-autotune, L365 (“A tuning result comes from tests on one GPU and one shape. A…”).
- Recap L7, computational-graphs. Evaluating a product gives a node with local derivative equal to its other operand. Branch contributions add in the reverse pass. [Prerequisite lesson](../../../content/lessons/computational-graphs.yaml).
- Recap L9, fast-attention. Blocking changes transfers of score and partial-output data. Under dense exact attention each permitted query–key pair still contributes, and normalization must remain global within the query row. [Prerequisite lesson](../../../content/lessons/fast-attention.yaml).
- Recap L11, gpu-inference-basics. A fused producer/consumer can retain a compatible intermediate on chip and avoid an HBM write and read, subject to actual tiling and register/shared-memory capacity. [Prerequisite lesson](../../../content/lessons/gpu-inference-basics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mlc-record-graph | L24 → L30, L25 → L38, L26 → L30 | L45, Top: a graph with input x, one softmax node and output y. Bottom: the… (visible labels include Before lowering: one…, elementwise, each exponential is used…) |
| mlc-fuse-elementwise | L104 → L188, L105 → L142, L106 → L146 | L115, A bar across the top stands for HBM, the GPU memory. Left: eager… (visible labels include HBM (GPU memory), 600 MB moved, blue: read, orange: write) |
| mlc-egraph | L216 → L226, L217 → L235, L218 → L235 | L251, An e-graph for (a times 2) divided by 2. Dashed boxes are groups of… (visible labels include ÷, a × 2 and a + a, dashed box: a group of…) |
| mlc-autotune | L319 → L325, L320 → L331, L321 → L331 | L334, Bar chart of made-up times for one fused kernel at three tile sizes:… (visible labels include time (µs), ≈ 60 µs, tile size (numbers per…) |
