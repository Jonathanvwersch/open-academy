# Inference metrics

[Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102) distinguishes prefill, decode rate, latency and throughput; [NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/) supplies the memory ceiling.

| Passage and checked fields | Verification |
|---|---|
| infm-one-request — tldr L19, explain L23, Following one request L24, figure/accessible description L31, Three waits we measure L59, Tokens per second for one user L73, worked L78 | 101 token arrivals give 100 intervals after the first. TTFT .30 s, total 2.30 s, average gap .020 s and post-first rate 50 tokens/s. A single-token reply has no measurable inter-token interval. |
| infm-percentiles — tldr L107, explain L111, Many requests, many different waits L112, figure/accessible description L119, Percentiles L144, Why the tail matters L150, worked L153 | The sorted sample sums to 3280 ms. Under the declared nearest-rank convention p50,p90,p99 are items 5,9,10: 210,400,1200 ms. Mean 328 differs from tail. |
| infm-batching — tldr L181, explain L185, Throughput L186, Why a batch is cheap L192, Throughput and each user's wait L207, figure/accessible description L219, worked L245 | At the 40 tok/s per-user constraint batch 32 gives 50 per user, 1600 aggregate. Batch 64 gives the same total but 25 per user. These are illustrative measurements; 16 GB at 3.35 TB/s gives a 4.78 ms idealized weight-read floor. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L289 | infm-one-request | Subtract request submission from first arrival for TTFT; subtract adjacent token arrival timestamps for ITL. |
| Bullet 2, L290 | infm-one-request | N timestamps give N−1 intervals, whose sum telescopes to the last time minus the first. Reciprocal mean gap is the realized later-token rate. |
| Bullet 3, L291 | infm-one-request | If completion ends at the last arrival, TTFT plus the sum of gaps telescopes to total latency. With N=1 the sum is empty. |
| Bullet 4, L292 | infm-percentiles | The nearest-rank p-quantile uses sorted index ceil(pN), allowing ties and guaranteeing at least p of the sample at or below it. |
| Bullet 5, L293 | infm-batching | B sequences yielding one token each in time Δ produce B/Δ tokens/s in that step. Queueing and changes in Δ matter for request latency. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/inference-metrics.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With arrivals at 0 and emitted tokens at 2,2.5,3 seconds, TTFT is 2 seconds and the two inter-token gaps average .5 seconds. Aggregate token throughput uses total elapsed time.

- Opening L11 (“Inference means running a trained model to…”) → infm-batching, L188 (“A server's throughput is the total number of output tokens it…”).
- Opening L13 (“A reply can feel slow because it takes a while…”) → infm-one-request, L71 (“Five tokens have four gaps between them. TTFT measures the wait…”).
- Recap L7, autoregressive-lm. For tokens a,b,c the sequence mass factors as P(a)P(b|a)P(c|a,b). The prediction giving the factor for c can only see a,b. [Prerequisite lesson](../../../content/lessons/autoregressive-lm.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| infm-one-request | L20 → L28, L21 → L63, L22 → L90 | L31, A timeline in milliseconds for one reply of 5 tokens. The request is… (visible labels include one reply of 5 tokens,…, 310, end-to-end latency = 330…) |
| infm-percentiles | L108 → L146, L109 → L146, L110 → L148 | L119, Ten orange bars, the times to first token of ten requests sorted from… (visible labels include time to first token (ms)…, 6, requests, sorted from…) |
| infm-batching | L182 → L190, L183 → L242, L184 → L244 | L219, Two bar charts over batch sizes 1, 8, 32 and 64. Left, green bars of… (visible labels include throughput (tokens/s), 100, batch size) |
