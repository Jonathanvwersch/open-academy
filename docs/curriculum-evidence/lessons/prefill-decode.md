# Prefill, decode and sampling

[Pope et al., §2 and Fig. 1](https://arxiv.org/pdf/2211.05102) and [Holtzman et al., §3, nucleus sampling](https://arxiv.org/pdf/1904.09751)

| Passage and checked fields | Verification |
|---|---|
| pd-request-phases — tldr L23, explain L27, Reading the known prompt L28, Extending the answer L34, figure/accessible description L43, Where the waiting comes from L58, worked L67 | Prefill processes the complete supplied sequence under a causal mask. The last position can produce output token one. With timings 115+5=120 ms TTFT, the two remaining 20 ms gaps give 160 ms end-to-end. |
| pd-temperature — tldr L95, explain L99, Choosing from the scores L100, figure/accessible description L117, Scaling before softmax L127, Random draws and greedy choices L135, figure/accessible description L140, worked L151, Python L194 | Softmax(log4/2,0) gives (2/3,1/3). Uniform draw .70 produces No, as did the code; temperature tending down concentrates on the maximum, subject to ties. |
| pd-top-k — tldr L230, explain L234, Removing unlikely choices L235, figure/accessible description L244, Drawing after the cut L256, The cost of a fixed count L266, worked L269, Python L286 | Keeping the top two renormalizes (.4,.3) by .7. The sample .60 picks Maybe. Code produced (.57,.43,0,0) and Maybe. |
| pd-top-p — tldr L324, explain L328, Letting the number kept change L329, figure/accessible description L348, Different distributions, different counts L361, Choosing a token during generation L367, worked L370, Python L394 | Nucleus .8 needs the first three probabilities (.4+.3+.2=.9), giving normalized (.444,.333,.222,0). Sample .85 gives No, reproduced by the snippet. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
