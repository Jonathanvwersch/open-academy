# Reinforcement learning with verifiable rewards

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| RLVR-1 | objective, recap, where_this_fits, rlvr-checker.tldr/explain/worked, summary | DeepSeek-R1-Zero §2.2.2 distinguishes answer checks and format rewards. The lesson defines its own final-line protocol. Inspected the first rendered SVG and its description: replies 1 and 3 pass, 2 is incorrect, 4 is mathematically correct but fails extraction. Incomplete tests and judgment-dependent goals limit a checker. [DeepSeek-R1 v1, p. 6](https://arxiv.org/pdf/2501.12948v1) |
| RLVR-2 | rlvr-reward-code.tldr/explain/worked and code | Ran the published code. It returns [1,0,1,0]. Reversing lines selects the last matching prefix; the outer strip can remove indentation at the string boundary only. The suffix removal strips periods and spaces; text equality preserves leading zeros. Numerical equivalence would require a different parser. |
| RLVR-3 | rlvr-group-advantage.tldr/explain/worked, three-group comparison, summary | DeepSeekMath §4.1.2 p. 14 describes within-prompt normalized outcome reward shared across tokens. The lesson specifies population standard deviation. Alternating successes have mean/std 0.5/0.5 and advantages ±1; one success in five has mean/std 0.2/0.4 and advantages 2,−0.5. An explicitly guarded equal group gives zero. Rendered figure and description label the unnormalized ±0.5. [DeepSeekMath](https://arxiv.org/pdf/2402.03300) |
| RLVR-4 | rlvr-grpo-update.tldr/explain/worked, summary | §4.1.1–2 Eqs. 3–4 use old-batch rollout ratios, clipped surrogate, token-then-group averages and sampled KL. Under common support E_current[ref/current]=1. Clipping at 0.8/1.2 gives 1.2 at ratio 1.3, advantage 1, and −0.8 at ratio 0.7, advantage −1. A zero group eliminates the reward gradient while a KL penalty can still contribute. R1-Zero §2.2 starts directly from base weights and uses separate accuracy/format checks. [DeepSeekMath](https://arxiv.org/pdf/2402.03300) · [DeepSeek-R1](https://arxiv.org/pdf/2501.12948v1) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L294 | rlvr-checker | A deterministic checker evaluates the rule it was programmed to test. Passing that rule need not validate every reasoning step. |
| Bullet 2, L295 | rlvr-reward-code | Extracting and normalizing only the defined final-answer string determines which equivalent formats earn credit. |
| Bullet 3, L296 | rlvr-group-advantage | Centering makes group advantages sum to zero and division by a positive group spread fixes scale. An all-equal group provides no within-group distinction. |
| Bullet 4, L297 | rlvr-grpo-update | One outcome-level advantage applies across a completion’s token ratios. Samples drawn for the same prompt supply the baseline in this GRPO recipe. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/rl-verifiable-rewards.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. An exact-answer checker maps the parsed output to a score. It can check an answer while remaining insensitive to the quality of an ungraded derivation.

- Opening L15 (“Reinforcement learning with verifiable rewards…”) → rlvr-checker, L31 (“A verifiable reward is a reward computed by a program that…”).
- Opening L17 (“A learned reward model can overrate unfamiliar…”) → rlvr-group-advantage, L177 (“GRPO , group relative policy optimisation, uses the group's mean…”).
- Recap L7, sft. With response-only loss, prompt tokens enter the conditioning context but only labeled response predictions contribute directly to the objective. [Prerequisite lesson](../../../content/lessons/sft.yaml).
- Recap L9, policy-gradients. A sampled score-function term is (G−b)∇log π(a|s). Positive advantage favors that action locally. An action-independent baseline has zero expected score contribution conditional on state. [Prerequisite lesson](../../../content/lessons/policy-gradients.yaml).
- Recap L11, rlhf. A sampled KL penalty uses a policy/reference log probability difference for the generated tokens. Its expectation under the current policy gives a KL, while individual terms can be negative. [Prerequisite lesson](../../../content/lessons/rlhf.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rlvr-checker | L23 → L31, L24 → L31, L25 → L31 | L45, The checker gives 1 to replies 1 and 3 because their last Answer line… (visible labels include end of each reply, reward 0, reward 0, no Answer line) |
| rlvr-reward-code | L97 → L103, L98 → L109, L99 → L120 | No embedded SVG |
| rlvr-group-advantage | L169 → L177, L170 → L203, L171 → L212 | L180, Rewards for four replies, 1, 0, 1 and 0. The orange dashed line marks… (visible labels include reward 1, reply 4, distance from the mean…) |
| rlvr-grpo-update | L242 → L248, L243 → L252, L244 → L268 | No embedded SVG |
