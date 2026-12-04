# KV cache

[Kwon et al., §§2–4, Figs. 4–7](https://arxiv.org/pdf/2309.06180) · [Ainslie et al., §2 and Fig. 1](https://aclanthology.org/2023.emnlp-main.298.pdf) · [vLLM prefix caching, Automatic Prefix Caching](https://docs.vllm.ai/en/stable/design/prefix_caching/)

| Passage and checked fields | Verification |
|---|---|
| kvc-reuse — tldr L25, explain L29, Reuse keys and values for the prompt L30, figure/accessible description L39, How a decode call uses the cache L53, Limitations L59, worked L62, Python L79 | Each processed causal token adds keys and values at each layer. Three prompt tokens produce the first output before its KV entry exists; feeding it next gives four cached positions. The new query still attends over prior entries. Code generated token IDs [0,1] and recorded cache lengths [3,4]. |
| kvc-heads — tldr L120, explain L124, Share one key-value set L125, figure/accessible description L134, Count the key-value sets in memory L146, Limitations L158, worked L161 | For width 2 and 2-byte components a KV head pair consumes 8 bytes/token/layer. Four, two or one stored KV head(s) use 32,16,8 respectively with four query heads. |
| kvc-memory — tldr L188, explain L192, Build the size from one token L193, How sequence length and batch size change storage L209, Limitations L215, worked L218 | 2×32 layers×8 KV heads×128 elements×2 bytes=131072 bytes per position. Four 1000-token independent sequences use 0.524288 decimal GB excluding allocator overhead. [Llama 3, architecture](https://arxiv.org/pdf/2407.21783) |
| kvc-prefix — tldr L252, explain L256, Two requests start the same way L257, figure/accessible description L264, Reuse the matching beginning L275, Limitations L285, worked L290 | Two 800-token prompts sharing 600 initial tokens need 1000 token computations total if the full prefix is reusable, saving 600. vLLM caches complete matching blocks and incorporates prefix identity. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
