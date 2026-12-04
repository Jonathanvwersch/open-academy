# Speculative decoding

[Leviathan et al., §§2–3 and Algorithm 1](https://arxiv.org/pdf/2211.17192) · [Chen et al., §2](https://arxiv.org/pdf/2302.01318)

| Passage and checked fields | Verification |
|---|---|
| sd-draft-check — tldr L25, explain L29, Waiting for the next token L30, Checking a short guess L36, figure/accessible description L47, Read the target weights once for all checks L59, worked L62 | The target checks each guess against the prefix that precedes it. On first mismatch keep the target replacement and drop remaining drafts. Four draft steps and one target read cost ≈6.7 ms vs ≈14.3 for three serial target steps under the stated memory-only costs. |
| sd-expected-speed — tldr L101, explain L105, How many guesses survive? L106, Average tokens and time L112, Limitations L146, worked L149 | With homogeneous conditional acceptance .8, expected output 1+.8+.64+.512+.4096=3.3616. At k=4 and c=.1 normalized time is 1.4; estimated speedup 2.401×, before overhead or early EOS. |
| sd-exact-sampling — tldr L179, explain L183, Drawing tokens at random L184, figure/accessible description L191, Accepting a guess or drawing a replacement L202, How greedy checking fits this rule L226, worked L229 | Accept with min(1,p/q) for sampled q>0. The accepted masses are (.3,.3,.1), leaving rejection probability .3; (p−q)₊ normalizes entirely onto A. The resulting (.6,.3,.1) is exactly p. |
| sd-guess-sources — tldr L265, explain L269, Paying for a separate draft L270, Adding prediction heads L274, Looking up an earlier phrase L280, worked L287 | Greedy pattern lookup proposes + tax ;, first accepted then fee correction. Medusa parallel heads and EAGLE autoregressive feature prediction are different proposal mechanisms; exact preservation requires the matching verification rule. [Medusa §2](https://arxiv.org/pdf/2401.10774) · [EAGLE §3](https://arxiv.org/pdf/2401.15077) |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
