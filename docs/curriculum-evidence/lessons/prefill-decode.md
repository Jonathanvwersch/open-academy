# Prefill, decode and sampling

[Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102) and [Holtzman et al., §3, nucleus sampling](https://arxiv.org/pdf/1904.09751)

| Passage and checked fields | Verification |
|---|---|
| pd-request-phases — tldr L23, explain L27, Reading the known prompt L28, Extending the answer L34, figure/accessible description L43, Where the waiting comes from L58, worked L67 | Prefill processes the complete supplied sequence under a causal mask. The last position can produce output token one. With timings 115+5=120 ms TTFT, the two remaining 20 ms gaps give 160 ms end-to-end. |
| pd-temperature — tldr L95, explain L99, Choosing from the scores L100, figure/accessible description L117, Scaling before softmax L127, Random draws and greedy choices L135, figure/accessible description L140, worked L151, Python L194 | Softmax(log4/2,0) gives (2/3,1/3). Uniform draw .70 produces No, as did the code; temperature tending down concentrates on the maximum, subject to ties. |
| pd-top-k — tldr L230, explain L234, Removing unlikely choices L235, figure/accessible description L244, Drawing after the cut L256, The cost of a fixed count L266, worked L269, Python L286 | Keeping the top two renormalizes (.4,.3) by .7. The sample .60 picks Maybe. Code produced (.57,.43,0,0) and Maybe. |
| pd-top-p — tldr L324, explain L328, Letting the number kept change L329, figure/accessible description L348, Different distributions, different counts L361, Choosing a token during generation L367, worked L370, Python L394 | Nucleus .8 needs the first three probabilities (.4+.3+.2=.9), giving normalized (.444,.333,.222,0). Sample .85 gives No, reproduced by the snippet. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L437 | pd-request-phases | The prompt’s last state produces logits for token one. Waiting and other work can also contribute to first-token latency. |
| Bullet 2, L438 | pd-temperature | Dividing logits by a positive temperature preserves rank but changes the probabilities unless the scores tie. Greedy picks a maximum directly. |
| Bullet 3, L439 | pd-top-k | For (.4,.3,.2,.1), retaining two gives probabilities 4/7 and 3/7. |
| Bullet 4, L440 | pd-top-p | With p=.8 the cumulative mass .7 is insufficient, so the .2 item is included before renormalization. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/prefill-decode.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. All prompt positions are known during prefill. In ordinary autoregressive decoding the next sampled token must be available before the following position can use it.

- Opening L13 (“Prefill processes the prompt and supplies the…”) → pd-request-phases, L66 (“Be careful when counting passes. Prefill already supplies the…”).
- Opening L15 (“We'll follow a chat assistant as it answers a…”) → pd-request-phases, L68 (“Let's time the assistant's three-token answer. In this invented…”).
- Opening L17 (“Time to first token (TTFT) is the wait from…”) → pd-request-phases, L62 (“Decode largely sets the gaps between later tokens. Choosing and…”).
- Recap L7, autoregressive-lm. For tokens a,b,c the sequence mass factors as P(a)P(b|a)P(c|a,b). The prediction giving the factor for c can only see a,b. [Prerequisite lesson](../../../content/lessons/autoregressive-lm.yaml).
- Recap L9, inference-metrics. With arrivals at 0 and emitted tokens at 2,2.5,3 seconds, TTFT is 2 seconds and the two inter-token gaps average .5 seconds. Aggregate token throughput uses total elapsed time. [Prerequisite lesson](../../../content/lessons/inference-metrics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pd-request-phases | L24 → L32, L25 → L66, L26 → L62 | L43, Prefill processes the known prompt the cat sat and supplies the first… (visible labels include Prefill: known prompt, sat, Decode: feed the →…) |
| pd-temperature | L96 → L102, L97 → L114, L98 → L114 | L117, For Yes and No logits ln 4 and 0, the probability of Yes is about… (visible labels include Probability of Yes, τ = 0.5, τ = 2); L140, At temperature 2, Yes covers 0 to 2/3 and No covers 2/3 to 1. A draw… (visible labels include Yes: 2/3, 2/3, u = 0.70) |
| pd-top-k | L231 → L237, L232 → L239, L233 → L239 | L244, Read sorted choices across each row. Top-k with k equals 2 keeps Yes… (visible labels include Sorted choices, k = 2, No, Then sample from the…) |
| pd-top-p | L325 → L333, L326 → L331, L327 → L333 | L348, Sorted probabilities Yes 0.4, Maybe 0.3, No 0.2, full stop 0.1 form a… (visible labels include Sorted probability, p =…, 0, threshold 0.8) |
