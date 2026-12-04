# Inference metrics

[Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102) distinguishes prefill, decode rate, latency and throughput; [NVIDIA H100 SXM, Product Specifications, sparsity footnote](https://www.nvidia.com/en-eu/data-center/h100/) supplies the memory ceiling.

| Passage and checked fields | Verification |
|---|---|
| infm-one-request — tldr L19, explain L23, Following one request L24, figure/accessible description L31, Three waits we measure L59, Tokens per second for one user L73, worked L78 | 101 token arrivals give 100 intervals after the first. TTFT .30 s, total 2.30 s, average gap .020 s and post-first rate 50 tokens/s. A single-token reply has no measurable inter-token interval. |
| infm-percentiles — tldr L107, explain L111, Many requests, many different waits L112, figure/accessible description L119, Percentiles L144, Why the tail matters L150, worked L153 | The sorted sample sums to 3280 ms. Under the declared nearest-rank convention p50,p90,p99 are items 5,9,10: 210,400,1200 ms. Mean 328 differs from tail. |
| infm-batching — tldr L181, explain L185, Throughput L186, Why a batch is cheap L192, Throughput and each user's wait L207, figure/accessible description L219, worked L245 | At the 40 tok/s per-user constraint batch 32 gives 50 per user, 1600 aggregate. Batch 64 gives the same total but 25 per user. These are illustrative measurements; 16 GB at 3.35 TB/s gives a 4.78 ms idealized weight-read floor. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
