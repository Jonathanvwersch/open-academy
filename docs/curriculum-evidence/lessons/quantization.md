# Quantization

[NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/) · [Dettmers et al., §§2–3](https://arxiv.org/pdf/2208.07339). Figures use decimal units and weight-only ceilings.

| Passage and checked fields | Verification |
|---|---|
| qz-memory-speed — tldr L21, explain L25, Our running example L26, Memory at each precision L30, figure/accessible description L45, Speed during decode L59, worked L77 | Packing two 4-bit weights per byte gives 4 GB for 8B parameters and 1.194 ms per full weight read, reciprocal ≈838 tok/s. Group metadata, unpacking, other data traffic and nonpeak efficiency will affect measurements. |
| qz-int8-scale — tldr L105, explain L109, Set the distance between codes L110, figure/accessible description L117, The rule L142, How big is the error? L152, worked L165, Python L182 | The specified symmetric range is −127…127, scale .01. Encoded [127,−51,1,33] reconstructs [1.27,−.51,.01,.33]. Code printed these integers and max error .004, within half a grid step if unclipped. |
| qz-formats — tldr L225, explain L229, Two kinds of format L230, figure/accessible description L237, What we quantise L313, worked L320 | Range/exponent tradeoffs differ for FP16, BF16 and specified E4M3 variant; integer interpretation needs a scale. A rounded dense FP8 arithmetic peak twice 16-bit gives 8 vs 16 ms under this compute model; INT4 and 8-bit weight read-only floors are 1.2 and 2.4 ms. |
| qz-quality — tldr L347, explain L351, Why we have to measure L352, Loss on text outside the training set L356, Tests on real tasks L377, worked L382 | Perplexities exp(2) and exp(2.08) are 7.39 and 8.00. Paired correctness differences across 500 items give 8 percentage points; estimated SE≈.0234 using the sample variance of paired differences. Quality is task- and sample-specific. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
