# GPU inference basics

[NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/) · [NVIDIA Hopper architecture, H100 SM and memory hierarchy](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) · [Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102)

| Passage and checked fields | Verification |
|---|---|
| gib-model-memory — tldr L23, explain L27, Bytes per number L28, Memory for the weights L41, figure/accessible description L52, Room for more than the weights L84, worked L87, Python L106 | Rounded 8 billion weights occupy 32,16,8 decimal GB at 4,2,1 byte each; 80 GB leaves 48,64,72 for everything else. Executed dtype-size example gave 67,108,864/33,554,432/16,777,216 bytes. |
| gib-memory-hierarchy — tldr L131, explain L135, The parts of a GPU L136, Three levels of memory L142, figure/accessible description L149, Memory bandwidth L172, worked L181 | H100 SXM has 132 SMs and 50 MB L2. Even the illustrative sum of on-chip capacities ≈116 MB is about 138× below the model weights; different stores have different uses. 16 GB / 3.35 TB/s≈4.776 ms. |
| gib-decode-bound — tldr L206, explain L210, Decoding reads the weights L211, Reading time and maths time L217, Sharing one read across a batch L237, figure/accessible description L252, Limits of the decode estimate L276, worked L279 | With eight batched tokens, estimated dense arithmetic time is .128 ms versus 4.776 ms weight read. Optimistic aggregate bound 1,675 tok/s assumes a single read at peak and excludes cache traffic, communication and other work. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L305 | gib-model-memory | Four bytes per FP32 weight and two per FP16/BF16 weight give raw storage; quantization metadata and other runtime state are extra. |
| Bullet 2, L306 | gib-model-memory, gib-memory-hierarchy | The 80 GB capacity is for the cited H100 SXM variant and includes space needed for all allocations, including per-request KV state. |
| Bullet 3, L307 | gib-memory-hierarchy | On-chip memory cannot retain an entire multibillion-weight model. HBM bandwidth limits how quickly a fresh weight read can finish. |
| Bullet 4, L308 | gib-decode-bound | Dividing the stated peak HBM bandwidth by one full model weight read gives the approximate 209 tokens/s ideal upper bound for its single stream assumption. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/gpu-inference-basics.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Eight billion parameters ×2 bytes gives 16 billion bytes before caches, activations and runtime buffers. Peak device throughput bounds differ from observed rates.

- Opening L13 (“A GPU (graphics processing unit) is a chip with…”) → gib-memory-hierarchy, L144 (“HBM (high-bandwidth memory) is the GPU's main memory. The…”).
- Opening L15 (“We'll check whether the weights fit and how…”) → gib-model-memory, L49 (“Our H100 SXM has 80 GB of memory. We use 8 billion parameters as…”).
- Opening L17 (“Once a model fits, its arithmetic intensity…”) → gib-decode-bound, L213 (“During decoding , each model pass uses the previous token to…”).
- Recap L7, arithmetic-intensity. F FLOPs and B bytes take at least max(F/P,B/W) seconds under peak compute P and bandwidth W. Comparing F/B with P/W identifies the idealized bottleneck. [Prerequisite lesson](../../../content/lessons/arithmetic-intensity.yaml).
- Recap L9, inference-metrics. A 16 GB read at 3.35 TB/s takes approximately 4.78 ms at peak bandwidth. Sharing that read across a batch increases total ideal tokens per second. [Prerequisite lesson](../../../content/lessons/inference-metrics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| gib-model-memory | L24 → L30, L25 → L110, L26 → L86 | L52, Bar chart of weight memory. A red dashed line marks the 80 GB… (visible labels include 8B model, FP32, 32 GB, H100 memory: 80 GB) |
| gib-memory-hierarchy | L132 → L146, L133 → L190, L134 → L180 | L149, Three layers of memory on the H100. At the bottom, HBM, 80 GB, holds… (visible labels include on the chip (SRAM), each: Tensor Cores and…, 3.35 TB/s) |
| gib-decode-bound | L207 → L280, L208 → L239, L209 → L249 | L252, Bars drawn to scale for one decode step of Llama 3 8B at BF16 on an… (visible labels include B = 1, maths: 4.8 ms, one decode step, drawn…) |
