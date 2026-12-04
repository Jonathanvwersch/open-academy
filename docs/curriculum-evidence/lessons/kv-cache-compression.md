# KV cache compression

[GQA §2 and Table 1](https://aclanthology.org/2023.emnlp-main.298.pdf) · [Xiao et al., StreamingLLM](https://arxiv.org/abs/2309.17453)

| Passage and checked fields | Verification |
|---|---|
| kvcc-budget — tldr L20, explain L24, The budget for a batch L25, figure/accessible description L34, Round down to a whole token L43, worked L50, Python L62 | Example footprint 128 bytes per position/conversation times two sequences gives 256 bytes per simultaneous position. Budget 2560 permits ten, as confirmed by the executable example. |
| kvcc-heads — tldr L84, explain L88, One stored head per group L89, figure/accessible description L100, Turn separate heads into shared heads L114, worked L121 | Four query heads sharing two KV groups halves cache at fixed width. The T5-XXL TriviaQA F1 scores 81.9 vs 81.6 are Table 1 dev results; models were selected on dev and GQA was uptrained. |
| kvcc-bits — tldr L142, explain L146, Store integer codes and scales L147, figure/accessible description L160, Count the scales too L174, Check the quality after rounding L178, worked L181 | 640 4-bit codes occupy 320 bytes. Forty 2-byte scales add 80 bytes, giving 400 total vs original 1280. Effective compression is 3.2× with exactly this group size and no padding. |
| kvcc-window — tldr L206, explain L210, A sliding window L211, Keep a few early tokens L215, figure/accessible description L222, Once the cache is full L233, worked L238, Python L250 | Keeping first two and last three positions at length nine yields [1,2,7,8,9], five slots ×64 bytes=320. Code agrees. Retained prefix tokens can stabilize attention while discarded middle content is inaccessible. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L271 | kvcc-budget | BT token rows at c bytes each fit iff BTc≤M in this idealized equal-length cache. |
| Bullet 2, L272 | kvcc-heads | Holding layer count, lengths and head width fixed makes storage linear in the number of KV heads, giving G/H. |
| Bullet 3, L273 | kvcc-bits | Packing at a lower bit width saves payload bytes; scales and rounding effects remain in the measured memory and quality. |
| Bullet 4, L274 | kvcc-window | For disjoint prefix and window sets the upper bound is S+W. Overlap reduces actual count, and evicted positions are unavailable. |

The closing synthesis at L276 combines the three independent storage factors: retained positions times KV heads times bytes per head, plus applicable quantization scales. The largest saving therefore depends on the initial dimensions and the proposed changes.

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/kv-cache-compression.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Halving the stored bytes per KV scalar halves its ideal payload at fixed token and head counts. Grouped heads, context selection and quantized storage save memory by distinct mechanisms.

- Opening L13 (“KV-cache compression reduces the memory needed…”) → kvcc-budget, L51 (“Our text assistant has 2 layers, 4 key-value heads in each layer…”).
- Opening L15 (“A long context is a long sequence of tokens…”) → kvcc-window, L237 (“The assistant can keep processing new tokens with a fixed cache…”).
- Recap L7, kv-cache. At fixed batch and dtype, each stored token adds keys and values at every layer. Payload is 2×layers×KV heads×head width×bytes per scalar per cached token. [Prerequisite lesson](../../../content/lessons/kv-cache.yaml).
- Recap L9, quantization. With scale .5 and zero point 0, level 3 reconstructs 1.5. Rounding and clipping cause representation error; storage comparisons must account for metadata. [Prerequisite lesson](../../../content/lessons/quantization.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| kvcc-budget | L21 → L51, L22 → L31, L23 → L45 | L34, Two conversations have two cached tokens each. The next column would… (visible labels include Cached, Next, Conversation 1, Conversation 2) |
| kvcc-heads | L85 → L97, L86 → L96, L87 → L118 | L100, Four query heads form two groups. Queries 1 and 2 read key-value head… (visible labels include Query heads, 4, KV B) |
| kvcc-bits | L143 → L149, L144 → L190, L145 → L180 | L160, A block of 16 four-bit codes fills eight bytes, two codes to a byte.… (visible labels include 16 codes in 8 bytes, Two codes in each byte, Shared scale, 2 bytes) |
| kvcc-window | L207 → L213, L208 → L217, L209 → L237 | L222, After token 8, the assistant keeps tokens 1, 2, 6, 7 and 8. Tokens 3… (visible labels include After token 8, 1, 3–6) |
