# KV cache compression

[GQA §2 and Table 1](https://aclanthology.org/2023.emnlp-main.298.pdf) · [Xiao et al., StreamingLLM](https://arxiv.org/abs/2309.17453)

| Passage and checked fields | Verification |
|---|---|
| kvcc-budget — tldr L20, explain L24, The budget for a batch L25, figure/accessible description L34, Round down to a whole token L43, worked L50, Python L62 | Example footprint 128 bytes per position/conversation times two sequences gives 256 bytes per simultaneous position. Budget 2560 permits ten, as confirmed by the executable example. |
| kvcc-heads — tldr L84, explain L88, One stored head per group L89, figure/accessible description L100, Turn separate heads into shared heads L114, worked L121 | Four query heads sharing two KV groups halves cache at fixed width. The T5-XXL TriviaQA F1 scores 81.9 vs 81.6 are Table 1 dev results; models were selected on dev and GQA was uptrained. |
| kvcc-bits — tldr L142, explain L146, Store integer codes and scales L147, figure/accessible description L160, Count the scales too L174, Check the quality after rounding L178, worked L181 | 640 4-bit codes occupy 320 bytes. Forty 2-byte scales add 80 bytes, giving 400 total vs original 1280. Effective compression is 3.2× with exactly this group size and no padding. |
| kvcc-window — tldr L206, explain L210, A sliding window L211, Keep a few early tokens L215, figure/accessible description L222, Once the cache is full L233, worked L238, Python L250 | Keeping first two and last three positions at length nine yields [1,2,7,8,9], five slots ×64 bytes=320. Code agrees. Retained prefix tokens can stabilize attention while discarded middle content is inaccessible. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
