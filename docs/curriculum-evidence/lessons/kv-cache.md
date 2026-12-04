# KV cache

[Kwon et al., §§2–4, Figs. 4–7](https://arxiv.org/pdf/2309.06180) · [Ainslie et al., §2 and Fig. 1](https://aclanthology.org/2023.emnlp-main.298.pdf) · [vLLM prefix caching, Automatic Prefix Caching](https://docs.vllm.ai/en/stable/design/prefix_caching/)

| Passage and checked fields | Verification |
|---|---|
| kvc-reuse — tldr L25, explain L29, Reuse keys and values for the prompt L30, figure/accessible description L39, How a decode call uses the cache L53, Limitations L59, worked L62, Python L79 | Each processed causal token adds keys and values at each layer. Three prompt tokens produce the first output before its KV entry exists; feeding it next gives four cached positions. The new query still attends over prior entries. Code generated token IDs [0,1] and recorded cache lengths [3,4]. |
| kvc-heads — tldr L120, explain L124, Share one key-value set L125, figure/accessible description L134, Count the key-value sets in memory L146, Limitations L158, worked L161 | For width 2 and 2-byte components a KV head pair consumes 8 bytes/token/layer. Four, two or one stored KV head(s) use 32,16,8 respectively with four query heads. |
| kvc-memory — tldr L188, explain L192, Build the size from one token L193, How sequence length and batch size change storage L209, Limitations L215, worked L218 | 2×32 layers×8 KV heads×128 elements×2 bytes=131072 bytes per position. Four 1000-token independent sequences use 0.524288 decimal GB excluding allocator overhead. [Llama 3, architecture](https://arxiv.org/pdf/2407.21783) |
| kvc-prefix — tldr L252, explain L256, Two requests start the same way L257, figure/accessible description L264, Reuse the matching beginning L275, Limitations L285, worked L290 | Two 800-token prompts sharing 600 initial tokens need 1000 token computations total if the full prefix is reusable, saving 600. vLLM caches complete matching blocks and incorporates prefix identity. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L311 | kvc-reuse | The executed decoder generated two tokens but recorded lengths 3 then 4: the most recently emitted token enters the cache on its next processing step. |
| Bullet 2, L312 | kvc-heads | The stated configuration has 32/8=4 query heads per KV head. Only KV heads contribute to stored KV tensor width. |
| Bullet 3, L313 | kvc-memory | Count both K and V, then multiply the dimensions L,nKV,dh,T,B and bytes per element. Two bytes correspond to 16-bit storage. |
| Bullet 4, L314 | kvc-prefix | Reusing 600 common tokens in two 800-token prompts saves 600 token evaluations when all match. New suffixes still need computation. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/kv-cache.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. At fixed batch and dtype, each stored token adds keys and values at every layer. Payload is 2×layers×KV heads×head width×bytes per scalar per cached token.

- Opening L15 (“A KV cache stores earlier tokens' attention…”) → kvc-reuse, L65 (“1. Prefill the prompt. Processing its three tokens stores three…”).
- Opening L17 (“Prefill fills the cache with keys and values…”) → kvc-memory, L195 (“Our assistant's cache grows whenever it processes another token.…”).
- Opening L19 (“We'll follow a chat assistant running Llama 3…”) → kvc-memory, L217 (“This counts the stored numbers alone. Servers can reserve a…”).
- Recap L7, multi-head-attention. With width d=8 and h=2 uniform heads, each head uses d_k=4. Two distinct row normalizations precede concatenating outputs and mixing them with W_O. [Prerequisite lesson](../../../content/lessons/multi-head-attention.yaml).
- Recap L9, prefill-decode. All prompt positions are known during prefill. In ordinary autoregressive decoding the next sampled token must be available before the following position can use it. [Prerequisite lesson](../../../content/lessons/prefill-decode.yaml).
- Recap L11, gpu-inference-basics. Eight billion parameters ×2 bytes gives 16 billion bytes before caches, activations and runtime buffers. Peak device throughput bounds differ from observed rates. [Prerequisite lesson](../../../content/lessons/gpu-inference-basics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| kvc-reuse | L26 → L34, L27 → L61, L28 → L68 | L39, One layer keeps a key and value for each of prompt tokens 1, 2 and 3… (visible labels include One layer's keys and…, key/value, New query reads all four…) |
| kvc-heads | L121 → L129, L122 → L127, L123 → L129 | L134, Four query heads in two groups. Query heads 1 and 2 read key-value… (visible labels include Queries, 4, Each shared set is…) |
| kvc-memory | L189 → L197, L190 → L217, L191 → L240 | No embedded SVG |
| kvc-prefix | L253 → L259, L254 → L277, L255 → L291 | L264, Two four-token requests share the first three token IDs, 7, 8 and 9,… (visible labels include Old, 2, 5) |
