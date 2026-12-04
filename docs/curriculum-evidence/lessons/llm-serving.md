# LLM serving

[Kwon et al., §§2–4, Figs. 4–7](https://arxiv.org/pdf/2309.06180) · [Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102) · [Sarathi-Serve, chunked prefills](https://arxiv.org/pdf/2403.02310) · [DistServe, prefill/decode disaggregation](https://arxiv.org/pdf/2401.09670)

| Passage and checked fields | Verification |
|---|---|
| lsv-batching — tldr L23, explain L27, Generate tokens for several replies together L28, Two ways to fill the batch L36, figure/accessible description L41, Measuring the gain L109, worked L116 | Four replies emit twelve tokens. Static groups take eight 5 ms steps for 300 tok/s; immediately filling slots takes six steps for 400 tok/s. Toy scheduling assumes constant step time and no prefill overhead. |
| lsv-paging — tldr L145, explain L149, Memory limits the batch L150, Blocks and a block table L160, figure/accessible description L165, worked L267 | 64 GB /131072 bytes gives 488281 complete token slots. Reserving 2048 gives 238 requests; block-16 allocation for 500-token sequences rounds each to 512 positions and fits 953. Other memory allocations are excluded. |
| lsv-parallel — tldr L294, explain L298, When one GPU isn't enough L299, Splitting each matrix L305, figure/accessible description L310, Splitting the experts L340, figure/accessible description L345, worked L369 | Two independent replicas can double aggregate throughput under sufficient independent load without reducing one request’s gap. Splitting rows across two devices yields local dot products 3,7 and requires communication; idealized weight-read floor halves. |
| lsv-prefill — tldr L404, explain L408, A long prompt joins the batch L409, figure/accessible description L426, Two ways to stop the stall L463, Choosing a setup for the whole server L469, worked L475 | 2000 prompt tokens ×16B FLOPs /1 PFLOP/s =32 ms. Four 500-token chunks distribute the interference with ongoing decode. Disaggregation adds KV transfer, approximately 262 MB in the supplied example, before decode worker consumes it. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L507 | lsv-batching | A jointly computed step can amortize one weight read across requests; continuous admission can fill slots before an entire cohort finishes. |
| Bullet 2, L508 | lsv-paging | Dividing sequence length by block size and rounding up leaves at most one partially filled final block for that sequence. |
| Bullet 3, L509 | lsv-parallel | Independent replicas need sufficient requests. Tensor parallelism divides weight work but incurs synchronization and communication. |
| Bullet 4, L510 | lsv-prefill | Splitting prefill into chunks changes which decode steps compete with prompt work. Separate workers must transfer the computed prefix state. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/llm-serving.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A request completing generation frees a batch slot. Continuous batching can insert a waiting request before the other active sequences finish.

- Opening L15 (“Serving an LLM means running it to answer…”) → lsv-paging, L282 (“In this example paging lets about four times as many requests…”).
- Opening L17 (“Several replies can share one read of the…”) → lsv-parallel, L370 (“Let's compare one GPU, two replicas and tensor parallelism over…”).
- Recap L7, mixture-of-experts. Selecting two of eight expert MLPs per token invokes two expert computations while all eight sets of parameters still occupy storage. [Prerequisite lesson](../../../content/lessons/mixture-of-experts.yaml).
- Recap L9, kv-cache. At fixed batch and dtype, each stored token adds keys and values at every layer. Payload is 2×layers×KV heads×head width×bytes per scalar per cached token. [Prerequisite lesson](../../../content/lessons/kv-cache.yaml).
- Recap L11, inference-metrics. With arrivals at 0 and emitted tokens at 2,2.5,3 seconds, TTFT is 2 seconds and the two inter-token gaps average .5 seconds. Aggregate token throughput uses total elapsed time. [Prerequisite lesson](../../../content/lessons/inference-metrics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| lsv-batching | L24 → L32, L25 → L115, L26 → L107 | L41, Two timelines for a server with 2 slots and 4 requests needing 6, 2,… (visible labels include Static batching: 8 steps, 40, ms) |
| lsv-paging | L146 → L158, L147 → L258, L148 → L268 | L165, A toy memory of 8 blocks, each holding 4 tokens. Request A has 10… (visible labels include One reserved stretch per…, block 0, blocks 2, 4 and 7 are…) |
| lsv-parallel | L295 → L342, L296 → L378, L297 → L301 | L310, Tensor parallelism on the multiply y = W x with W = [[1, 2], [3, 4]]… (visible labels include W = [[1, 2], [3, 4]] and…, GPU 2 holds row 2 of W:…, swap results: both GPUs…); L345, Expert parallelism: 8 experts spread over 4 GPUs, two on each. GPU 1… (visible labels include one token: the router…, GPU 3, experts 3 and 6 run on…) |
| lsv-prefill | L405 → L411, L406 → L465, L407 → L473 | L426, Two rows of decode steps drawn to scale, one box per step. Top row,… (visible labels include Gaps between tokens for…, 5 ms, step also carries prompt…) |
