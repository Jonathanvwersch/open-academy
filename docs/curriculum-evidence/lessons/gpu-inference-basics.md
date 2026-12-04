# GPU inference basics

[NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/) · [NVIDIA Hopper architecture, H100 SM and memory hierarchy](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) · [Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102)

| Passage and checked fields | Verification |
|---|---|
| gib-model-memory — tldr L23, explain L27, Bytes per number L28, Memory for the weights L41, figure/accessible description L52, Room for more than the weights L84, worked L87, Python L106 | Rounded 8 billion weights occupy 32,16,8 decimal GB at 4,2,1 byte each; 80 GB leaves 48,64,72 for everything else. Executed dtype-size example gave 67,108,864/33,554,432/16,777,216 bytes. |
| gib-memory-hierarchy — tldr L131, explain L135, The parts of a GPU L136, Three levels of memory L142, figure/accessible description L149, Memory bandwidth L172, worked L181 | H100 SXM has 132 SMs and 50 MB L2. Even the illustrative sum of on-chip capacities ≈116 MB is about 138× below the model weights; different stores have different uses. 16 GB / 3.35 TB/s≈4.776 ms. |
| gib-decode-bound — tldr L206, explain L210, Decoding reads the weights L211, Reading time and maths time L217, Sharing one read across a batch L237, figure/accessible description L252, Limits of the decode estimate L276, worked L279 | With eight batched tokens, estimated dense arithmetic time is .128 ms versus 4.776 ms weight read. Optimistic aggregate bound 1,675 tok/s assumes a single read at peak and excludes cache traffic, communication and other work. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
