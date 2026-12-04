# RLHF

| Passage | Occurrence in rlhf.yaml | Evidence and scope |
|---|---|---|
| RLHF-1 | objective, recap, where_this_fits, rlhf-rl-terms.tldr/explain/worked, summary | InstructGPT §3.1 Fig. 2 and §3.5 describe a prompt, generated completion and terminal reward; factorizing the response action into autoregressive token choices yields prefix states. In the explicit EOS example 0.5×0.8×0.9=0.36, ln(0.36)=−1.02165, and undiscounted return 2.5. The first rendered SVG and its description put the scalar score on the last of three actions before KL adjustment. [Ouyang et al.](https://arxiv.org/pdf/2203.02155) |
| RLHF-2 | rlhf-kl-reward.tldr/explain/worked, beta table, summary | §3.5 Eq. 2 uses policy-minus-reference log probability and subtracts the product with beta. The four rows give 2.5, 2.3, 1.5 and −1.5. The negative sampled log ratio example gives 1.1. The frozen reference is distinct from the rollout policy in PPO §3 Eq. 7 and Algorithm 1. [InstructGPT](https://arxiv.org/pdf/2203.02155) · [PPO](https://arxiv.org/pdf/1707.06347) |
| RLHF-3 | rlhf-kl-average.tldr/explain/worked, summary | Expanding the expectation in Eq. 2 over replies from the current policy gives forward KL, assuming the stated reference support. For the two Bernoulli distributions 0.8 vs 0.5, the forward/reverse values are 0.192745 and 0.223144 nats. For 0.9 vs 0.6 the forward value is 0.226289 and beta=0.1 gives 0.022629. Finite independent sample averages can be negative. |
| RLHF-4 | rlhf-pipeline.tldr/explain/worked, summary | Fig. 2, §3.5 Eqs. 1–2, Fig. 1 and App. B give the three phases, human ranking, per-token penalty, PPO-ptx and held-out human preference comparison. The generated-batch log ratios sum to 2, giving reward components −0.1, −0.03 and 2.43. Their sum is 2.30. The second rendered SVG and its description distinguish the frozen reference, reward model and trainable policy. The comparison is limited to these prompts and raters. [Ouyang et al.](https://arxiv.org/pdf/2203.02155) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L288 | rlhf-rl-terms | Each generated token extends the state prefix. The reward model scores the finished response under the specified setup. |
| Bullet 2, L289 | rlhf-kl-reward | The sample log ratio compares the same response under policy and fixed reference. A negative sample log ratio can increase that response’s shaped reward. |
| Bullet 3, L290 | rlhf-kl-average | Weighting sample log ratios by current-policy probabilities yields KL(π||πref), which is nonnegative even when individual terms are negative. |
| Bullet 4, L291 | rlhf-pipeline | The demonstrations, ranked comparisons and policy rollouts enter different stages of the procedure; the reference policy stays frozen during PPO. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/rlhf.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A sampled KL penalty uses a policy/reference log probability difference for the generated tokens. Its expectation under the current policy gives a KL, while individual terms can be negative.

- Opening L17 (“RLHF stands for reinforcement learning from…”) → rlhf-pipeline, L251 (“3. Reinforcement learning. The policy starts as a second copy of…”).
- Opening L19 (“Supervised fine-tuning needs people to write…”) → rlhf-kl-reward, L103 (“We could run PPO with the reward model's score as the reward.…”).
- Recap L7, reward-models. A pairwise preference favors a higher score difference r(chosen)−r(rejected). An equal additive shift to both scores cancels. [Prerequisite lesson](../../../content/lessons/reward-models.yaml).
- Recap L9, ppo. For a sampled action with positive advantage, clipping caps the surrogate gain above 1+ε. It provides no hard guarantee on policy ratios after optimization. [Prerequisite lesson](../../../content/lessons/ppo.yaml).
- Recap L11, information-theory. Subtracting H(p) from H(p,q) gives Σp log(p/q). Taking the log policy/reference ratio under the policy supplies precisely that expectation. [Prerequisite lesson](../../../content/lessons/information-theory.yaml).
- Recap L13, sft. With response-only loss, prompt tokens enter the conditioning context but only labeled response predictions contribute directly to the objective. [Prerequisite lesson](../../../content/lessons/sft.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rlhf-rl-terms | L25 → L31, L26 → L33, L27 → L69 | L43, Reward model contributions before the KL adjustment for the reply… (visible labels include state, s₁: Name a colour. Blue, reward rφ = 2.5) |
| rlhf-kl-reward | L97 → L103, L98 → L107, L99 → L111 | No embedded SVG |
| rlhf-kl-average | L155 → L171, L156 → L161, L157 → L175 | No embedded SVG |
| rlhf-pipeline | L221 → L249, L222 → L250, L223 → L251 | L230, Supervised fine-tuning on example replies gives the SFT model. Its… (visible labels include 1. Supervised fine-tuning, frozen copy: πref, trains the policy πθ) |
