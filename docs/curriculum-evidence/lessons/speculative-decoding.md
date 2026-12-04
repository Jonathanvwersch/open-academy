# Speculative decoding

[Leviathan et al., §§2–3 and Algorithm 1](https://arxiv.org/pdf/2211.17192) · [Chen et al., §2](https://arxiv.org/pdf/2302.01318)

| Passage and checked fields | Verification |
|---|---|
| sd-draft-check — tldr L25, explain L29, Waiting for the next token L30, Checking a short guess L36, figure/accessible description L47, Read the target weights once for all checks L59, worked L62 | The target checks each guess against the prefix that precedes it. On first mismatch keep the target replacement and drop remaining drafts. Four draft steps and one target read cost ≈6.7 ms vs ≈14.3 for three serial target steps under the stated memory-only costs. |
| sd-expected-speed — tldr L101, explain L105, How many guesses survive? L106, Average tokens and time L112, Limitations L146, worked L149 | With homogeneous conditional acceptance .8, expected output 1+.8+.64+.512+.4096=3.3616. At k=4 and c=.1 normalized time is 1.4; estimated speedup 2.401×, before overhead or early EOS. |
| sd-exact-sampling — tldr L179, explain L183, Drawing tokens at random L184, figure/accessible description L191, Accepting a guess or drawing a replacement L202, How greedy checking fits this rule L226, worked L229 | Accept with min(1,p/q) for sampled q>0. The accepted masses are (.3,.3,.1), leaving rejection probability .3; (p−q)₊ normalizes entirely onto A. The resulting (.6,.3,.1) is exactly p. |
| sd-guess-sources — tldr L265, explain L269, Paying for a separate draft L270, Adding prediction heads L274, Looking up an earlier phrase L280, worked L287 | Greedy pattern lookup proposes + tax ;, first accepted then fee correction. Medusa parallel heads and EAGLE autoregressive feature prediction are different proposal mechanisms; exact preservation requires the matching verification rule. [Medusa §2](https://arxiv.org/pdf/2401.10774) · [EAGLE §3](https://arxiv.org/pdf/2401.15077) |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L312 | sd-draft-check | Rejection emits a corrected token, while full acceptance permits a bonus token when generation continues. Thus the round produces 1 through k+1 tokens under the stated condition. |
| Bullet 2, L313 | sd-expected-speed | The probability of reaching an additional output after j successful drafts is αʲ. Summing tails gives the geometric expected length. |
| Bullet 3, L314 | sd-exact-sampling | At each token the accepted mass is min(p,q), and the normalized positive residual restores exactly the remaining mass of p. |
| Bullet 4, L315 | sd-guess-sources | Separate drafts, extra heads and lookup can propose guesses. Correctness and speed depend on the verification and proposal cost. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/speculative-decoding.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With matched draft and target probabilities an exact acceptance test accepts all candidates. Poor draft overlap can erase speed gains. Correct sampling needs a correction distribution on rejection.

- Opening L17 (“Speculative decoding lets a small, fast draft…”) → sd-draft-check, L32 (“Decode waits for each token before producing the next. A draft…”).
- Opening L19 (“Ordinary decoding waits for each new token…”) → sd-draft-check, L32 (“Decode waits for each token before producing the next. A draft…”).
- Recap L7, prefill-decode. All prompt positions are known during prefill. In ordinary autoregressive decoding the next sampled token must be available before the following position can use it. [Prerequisite lesson](../../../content/lessons/prefill-decode.yaml).
- Recap L9, arithmetic-intensity. F FLOPs and B bytes take at least max(F/P,B/W) seconds under peak compute P and bandwidth W. Comparing F/B with P/W identifies the idealized bottleneck. [Prerequisite lesson](../../../content/lessons/arithmetic-intensity.yaml).
- Recap L11, kv-cache. Appending a sampled token requires running it through the layers to form its K and V. Tentative speculative suffix entries beyond an accepted prefix must be discarded. [Prerequisite lesson](../../../content/lessons/kv-cache.yaml).
- Recap L13, tokenization. A fixed token ID indexes a vocabulary entry. A text of two words can yield more than two subword tokens, depending on the vocabulary and algorithm. [Prerequisite lesson](../../../content/lessons/tokenization.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| sd-draft-check | L26 → L32, L27 → L61, L28 → L42 | L47, Four draft tokens Paris, period, It, is. The target predicts Paris,… (visible labels include Draft, ✓, The) |
| sd-expected-speed | L102 → L108, L103 → L131, L104 → L144 | No embedded SVG |
| sd-exact-sampling | L180 → L212, L181 → L212, L182 → L224 | L191, Target and draft probability bars for A, B, C. A has target 0.6 and… (visible labels include Green: the smaller bar…, C draft, 0.2) |
| sd-guess-sources | L266 → L272, L267 → L272, L268 → L286 | No embedded SVG |
