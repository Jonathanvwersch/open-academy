# Quantization

[NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/) · [Dettmers et al., §§2–3](https://arxiv.org/pdf/2208.07339). Figures use decimal units and weight-only ceilings.

| Passage and checked fields | Verification |
|---|---|
| qz-memory-speed — tldr L21, explain L25, Our running example L26, Memory at each precision L30, figure/accessible description L45, Speed during decode L59, worked L77 | Packing two 4-bit weights per byte gives 4 GB for 8B parameters and 1.194 ms per full weight read, reciprocal ≈838 tok/s. Group metadata, unpacking, other data traffic and nonpeak efficiency will affect measurements. |
| qz-int8-scale — tldr L105, explain L109, Set the distance between codes L110, figure/accessible description L117, The rule L142, How big is the error? L152, worked L165, Python L182 | The specified symmetric range is −127…127, scale .01. Encoded [127,−51,1,33] reconstructs [1.27,−.51,.01,.33]. Code printed these integers and max error .004, within half a grid step if unclipped. |
| qz-formats — tldr L225, explain L229, Two kinds of format L230, figure/accessible description L237, What we quantise L313, worked L320 | Range/exponent tradeoffs differ for FP16, BF16 and specified E4M3 variant; integer interpretation needs a scale. A rounded dense FP8 arithmetic peak twice 16-bit gives 8 vs 16 ms under this compute model; INT4 and 8-bit weight read-only floors are 1.2 and 2.4 ms. |
| qz-quality — tldr L347, explain L351, Why we have to measure L352, Loss on text outside the training set L356, Tests on real tasks L377, worked L382 | Perplexities exp(2) and exp(2.08) are 7.39 and 8.00. Paired correctness differences across 500 items give 8 percentage points; estimated SE≈.0234 using the sample variance of paired differences. Quality is task- and sample-specific. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L410 | qz-memory-speed | Fewer bytes per weight lower obligatory traffic in the one-weight-read model, while kernel and nonweight costs remain. |
| Bullet 2, L411 | qz-int8-scale | In the symmetric scheme a nonzero column maximum maps to magnitude 127; explicit rounding and clipping bound the integers. A zero column needs its stated fallback. |
| Bullet 3, L412 | qz-formats | Narrower operands and a wider accumulator are compatible. Speed depends on supported kernels and whether that operation limits runtime. |
| Bullet 4, L413 | qz-quality | For perplexity computed from natural-log mean NLL, exponentiation is increasing. A downstream comparison can detect task-specific damage hidden by a small average NLL change. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/quantization.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With scale .5 and zero point 0, level 3 reconstructs 1.5. Rounding and clipping cause representation error; storage comparisons must account for metadata.

- Opening L13 (“Quantisation maps a model's numbers to a…”) → qz-formats, L315 (“Weight-only quantisation quantises the weights and leaves…”).
- Opening L15 (“Fewer bytes per weight can save memory and…”) → qz-quality, L381 (“Check the differences against the quality the product needs,…”).
- Recap L7, gpu-inference-basics. Eight billion parameters ×2 bytes gives 16 billion bytes before caches, activations and runtime buffers. Peak device throughput bounds differ from observed rates. [Prerequisite lesson](../../../content/lessons/gpu-inference-basics.yaml).
- Recap L9, descriptive-statistics. For 1,2,3 the sample mean is 2, centered squared sum is 2 and sample SD is 1. Under independent equal-variance sampling, mean standard error scales as 1/√n. [Prerequisite lesson](../../../content/lessons/descriptive-statistics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| qz-memory-speed | L22 → L80, L23 → L78, L24 → L78 | L45, Bars of Llama 3 8B weight memory at four precisions, drawn to scale… (visible labels include 80 GB of GPU memory, INT8, weight memory, and the…) |
| qz-int8-scale | L106 → L114, L107 → L114, L108 → L164 | L117, Two number lines. The top line runs from -1.27 to 1.27 and marks four… (visible labels include x, 0.006, divide by s = 0.01, then…) |
| qz-formats | L226 → L315, L227 → L317, L228 → L317 | L237, Bit layouts drawn as one box per bit. FP16 has 1 sign, 5 exponent and… (visible labels include FP16, -128 to 127, integer) |
| qz-quality | L348 → L379, L349 → L379, L350 → L381 | No embedded SVG |
