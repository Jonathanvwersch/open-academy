# Architecture and training paper evidence

Passage IDs map each guide's rationale, reading directions, questions, summary criteria and exemplar sentences to the opened version. Numbers after “exemplar” refer to sentences in order. Independent answers are in blind-responses.md.

## ResNet

| Passage ID | Guide coverage and scope |
| --- | --- |
| RES-01, introduction p. 1, Fig. 1 | Rationale, claim, rubric 1, exemplar 1. The deeper plain CIFAR-10 model incurs larger training error. This identifies an optimization difficulty in the tested models. [Paper](https://arxiv.org/pdf/1512.03385v1#page=1) |
| RES-02, §§3.1–3.2 p. 3, Fig. 2, Eq. 1 | Method, rubric 2, exemplar 2–3. Identity shortcuts make zero residual a possible setting. Easier optimization near identity is the authors' hypothesis. For unequal dimensions Eq. 2 allows a projection. The Transformer analogy is independently documented in §3.1 of the later paper. [ResNet](https://arxiv.org/pdf/1512.03385v1#page=3) · [Transformer](https://arxiv.org/pdf/1706.03762v7#page=3) |
| RES-03, §4.1 p. 5, Fig. 4 and Table 2; abstract p. 1 | Evidence, rubric 3, exemplar 4. Compared at 18 and 34 layers with matched parameter counts, shortcuts reverse degradation. The ensemble won the ILSVRC 2015 classification task. Identify the task in the exemplar. [Paper](https://arxiv.org/pdf/1512.03385v1#page=5) |
| RES-04, §4.1 p. 5, §4.2 pp. 7–8, Fig. 6 and Table 6 | Limitations, rubric 4, exemplar 5. Authors checked gradient norms, conjectured slow convergence and left its cause open. The 1,202-layer CIFAR-10 model improved training error while worsening test error. Qualify the rubric's generic “1000+” example with the tested dataset and outcome. [Paper](https://arxiv.org/pdf/1512.03385v1#page=8) |

## Attention Is All You Need

| Passage ID | Guide coverage and scope |
| --- | --- |
| ATT-01, §§1–3.1 pp. 2–3, Fig. 1 | Rationale, reading order, claim, rubric 1, exemplar 1. Recurrence is replaced for token interaction. Training parallelism across positions is distinct from autoregressive inference, which still produces output tokens successively. Add “during training” to rubric 1. [Paper](https://arxiv.org/pdf/1706.03762v7#page=3) |
| ATT-02, §§3.2.1–3.2.3 pp. 4–5, Fig. 2, Eq. 1, footnote 4 | Method, rubric 2, exemplar 2–5. Scale by square root of key dimension before softmax weights values. Different heads use learned projections. Decoder cross-attention sees the encoder; causal masking applies to decoder self-attention. The method rubric requires masks and multiple heads beyond the summary's generic request for “key idea.” Make those requirements visible. [Paper](https://arxiv.org/pdf/1706.03762v7#page=4) |
| ATT-03, §3.5 p. 6, §4 Table 1; §6.2 Table 3(E) | Positional encoding, limitations, rubric 4, exemplar 5 and 7. Fixed and learned positions perform similarly in the ablation. Extrapolation is a motivation. Dense encoder attention uses n² pairs. Parsing is the additional task (§6.3). [Paper](https://arxiv.org/pdf/1706.03762v7#page=6) |
| ATT-04, §6.1 p. 8, Table 2 | Evidence, rubric 3 and exemplar 6. English–German surpasses previous ensembles, English–French surpasses previous single systems, and training-cost FLOPs are estimates. The French BLEU differs between table (41.8) and prose (41.0); the guide makes only the comparison supported by both. [Paper](https://arxiv.org/pdf/1706.03762v7#page=8) |

## DPO

| Passage ID | Guide coverage and scope |
| --- | --- |
| DPO-01, §§3–4 pp. 3–5, Eq. 7 and following gradient display | Rationale, method and claim prompts, contribution/method rubrics, exemplar 1–3. Frozen-reference log ratios form a pairwise logit. The negative implicit-reward margin determines the sigmoid weight. No separately fitted reward or RL optimization is required. [Paper](https://arxiv.org/pdf/2305.18290v3#page=5) |
| DPO-02, §6.3 p. 9, Table 1 | Evidence prompt and rubric, exemplar 4. Shift from Reddit TL;DR to CNN/DailyMail. Each model is judged against references, at two temperatures. DPO leads PPO by 10 and 8 percentage points in those comparisons. [Paper](https://arxiv.org/pdf/2305.18290v3#page=9) |
| DPO-03, §6.4 p. 10, Table 2, §7 | Limitations prompt and rubric, exemplar 5, reading directions. GPT-4's simple prompt favored longer, repetitive outputs more than humans did; the concise prompt changes agreement. Validation uses sampled TL;DR comparisons. The generalization experiment is preliminary. The summary requests any experimental result and evaluation limit, while the evidence rubric credits only CNN/DailyMail. Align prompt and rubric. [Paper](https://arxiv.org/pdf/2305.18290v3#page=10) |

## PPO

| Passage ID | Guide coverage and scope |
| --- | --- |
| PPO-01, §§1–3 pp. 1–3, Eq. 7, Fig. 1 | Rationale, claim/method prompts, rubrics 1–2, exemplar 1–2 and 4–6. PPO simplifies trust-region optimization. Positive/negative advantage plateaus point in opposite directions. Clipping removes a sample's extra incentive; the actual probability ratio can lie outside the interval. [Paper](https://arxiv.org/pdf/1707.06347v2#page=3) |
| PPO-02, §5 p. 5, Alg. 1; §6.1 p. 6, Table 1 and Appendix A | Reading and limitations prompts, rubric 4, exemplar 3. Multiple minibatch epochs reuse a rollout. The seven-task, three-seed sweep tests selected clip and penalty settings, leaving many other implementation choices fixed. Anchor the limitations question to this sweep. [Paper](https://arxiv.org/pdf/1707.06347v2#page=6) |
| PPO-03, §§6.2–6.4 pp. 6–8, Fig. 3, Table 2 | Rationale, evidence, rubric 3, exemplar 7–8. TRPO is a continuous-control comparator; A2C/ACER are Atari comparators. The Atari sample-efficiency summary is aggregate, with different game wins under different metrics. Exemplar omits the limitation its summary requests. Add an empirical scope limitation. [Paper](https://arxiv.org/pdf/1707.06347v2#page=8) |

## Batch Normalization

| Passage ID | Guide coverage and scope |
| --- | --- |
| BN-01, §§1–2 pp. 1–2, §3.1 Algorithms 1–2 pp. 3–4 | Claim and method, rubrics 1–2, exemplar 1–3. Internal covariate shift is the proposed mechanism. Batch moments standardize features, then learned scale/shift restore flexibility. At inference fixed population estimates suffice. Moving averages are one option. Accept other valid population estimates under rubric 2. [Paper](https://arxiv.org/pdf/1502.03167v3#page=4) |
| BN-02, §4.1 p. 6, Fig. 1; §4.2 pp. 6–7, Figs. 2–3 | Evidence, limitation, rubrics 3–4 and exemplar 4–6. MNIST accuracy and selected sigmoid-input percentiles are observations. On ImageNet, BN-baseline and Inception reach 72.2% in 13.3M and 31M steps. Further changes plus higher learning rate reduce this to 2.1M in BN-x5. The experiment does not isolate a causal link from the plotted percentiles to faster training. [Paper](https://arxiv.org/pdf/1502.03167v3#page=7) |
| BN-03, Santurkar et al., §§2–3 pp. 3–6, discussion p. 9 | The limitations prompt attributes the smoothing hypothesis to later work. This study adds noise and examines optimization smoothness. It supports citing a concrete challenge to the original hypothesis; “now widely doubted” is a claim about consensus beyond this study. Replace with a named attribution and link or ask a question grounded in Fig. 1 alone. [Follow-up](https://arxiv.org/pdf/1805.11604#page=5) |
