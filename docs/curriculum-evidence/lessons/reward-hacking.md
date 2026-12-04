# Reward hacking

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| RH-1 | objective, recap, where_this_fits, rh-proxy.tldr/explain/worked, summary | Gao et al. §2 and Fig. 2 distinguish proxy and evaluator, and compare best-of-n sampling and RL. In the lesson's invented slate, argmax score picks C (5), while argmax quality picks B (4); the attained quality is 2. [Gao et al.](https://arxiv.org/pdf/2210.10760) |
| RH-2 | rh-overopt.tldr/explain/worked, chart/description, checkpoint table, summary | The rendered graphic has separate axes. At step 300 rating peaks at 6.8; by 500 score has risen 0.9, rating has fallen 1.2 and KL has risen 4 nats. Fig. 1 of Gao et al. reports a similar rise/fall against a larger synthetic gold reward model; the lesson's scores, raters and checkpoint data are illustrative. |
| RH-3 | rh-signs.tldr/explain/worked, diagnostic table and code, summary | Ran the toy function: returns 5 and 6 on the two covered examples and 0 on (1,1), whose sum is 2. The second toy trajectory triples mean length from 150 to 450 between steps 200 and 600 while judge score loses 1.5. The repeated calculation in the displayed reply gives 6. Greater length alone cannot establish degradation. |
| RH-4 | rh-defences.tldr/explain/worked, ensemble table, summary | InstructGPT §3.5 Eq. 2 gives sampled penalty. Using model 1 alone after penalty gives 4.3 and 3.8; averaging three scores yields 4 and 3 before the penalty. Shared ensemble errors persist. A patience of two checks selects step 300 after 400 and 500 decline. Reusing the selection data to estimate generalization would condition on the selection. [InstructGPT](https://arxiv.org/pdf/2203.02155) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L278 | rh-proxy | A proxy error can become the winning feature when maximizing over many candidate replies. |
| Bullet 2, L279 | rh-overopt | Overoptimization concerns the point where additional proxy gains coincide with lower independent quality, rather than simply a high proxy score. |
| Bullet 3, L280 | rh-signs | Opposing held-out and proxy trends justify inspecting actual samples. A curve alone cannot tell whether repetition or another strategy caused them. |
| Bullet 4, L281 | rh-defences | A KL cost discourages drift; sample review, checkpoints and multiple reward estimates address different failures. None ensures true quality. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/reward-hacking.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Maximizing a learned reward can favor a spurious feature, even when preferences favor a different behavior on fresh comparisons. High proxy score alone cannot certify alignment.

- Opening L13 (“Reward hacking is a model earning a high reward…”) → rh-overopt, L118 (“In this run the score rose at every checkpoint, but people's…”).
- Opening L15 (“The reward model in this RLHF setup scores each…”) → rh-proxy, L29 (“The reward model in RLHF plays the same part for what we really…”).
- Recap L7, rlhf. A sampled KL penalty uses a policy/reference log probability difference for the generated tokens. Its expectation under the current policy gives a KL, while individual terms can be negative. [Prerequisite lesson](../../../content/lessons/rlhf.yaml).
- Recap L9, reward-design. A proxy may reward an action that damages the intended outcome, because maximizing the proxy orders actions according to its own numerical scores. [Prerequisite lesson](../../../content/lessons/reward-design.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rh-proxy | L21 → L29, L22 → L29, L23 → L52 | No embedded SVG |
| rh-overopt | L77 → L85, L78 → L85, L79 → L87 | L94, Over 500 training steps, the reward model score rises from 0 to 3.3.… (visible labels include reward model score, 0, peak 6.8 at step 300) |
| rh-signs | L160 → L168, L161 → L166, L162 → L172 | No embedded SVG |
| rh-defences | L228 → L236, L229 → L240, L230 → L246 | No embedded SVG |
