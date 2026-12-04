# LLM serving

[Kwon et al., §§2–4, Figs. 4–7](https://arxiv.org/pdf/2309.06180) · [Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102) · [Sarathi-Serve, chunked prefills](https://arxiv.org/pdf/2403.02310) · [DistServe, prefill/decode disaggregation](https://arxiv.org/pdf/2401.09670)

| Passage and checked fields | Verification |
|---|---|
| lsv-batching — tldr L23, explain L27, Generate tokens for several replies together L28, Two ways to fill the batch L36, figure/accessible description L41, Measuring the gain L109, worked L116 | Four replies emit twelve tokens. Static groups take eight 5 ms steps for 300 tok/s; immediately filling slots takes six steps for 400 tok/s. Toy scheduling assumes constant step time and no prefill overhead. |
| lsv-paging — tldr L145, explain L149, Memory limits the batch L150, Blocks and a block table L160, figure/accessible description L165, worked L267 | 64 GB /131072 bytes gives 488281 complete token slots. Reserving 2048 gives 238 requests; block-16 allocation for 500-token sequences rounds each to 512 positions and fits 953. Other memory allocations are excluded. |
| lsv-parallel — tldr L294, explain L298, When one GPU isn't enough L299, Splitting each matrix L305, figure/accessible description L310, Splitting the experts L340, figure/accessible description L345, worked L369 | Two independent replicas can double aggregate throughput under sufficient independent load without reducing one request’s gap. Splitting rows across two devices yields local dot products 3,7 and requires communication; idealized weight-read floor halves. |
| lsv-prefill — tldr L404, explain L408, A long prompt joins the batch L409, figure/accessible description L426, Two ways to stop the stall L463, Choosing a setup for the whole server L469, worked L475 | 2000 prompt tokens ×16B FLOPs /1 PFLOP/s =32 ms. Four 500-token chunks distribute the interference with ongoing decode. Disaggregation adds KV transfer, approximately 262 MB in the supplied example, before decode worker consumes it. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
