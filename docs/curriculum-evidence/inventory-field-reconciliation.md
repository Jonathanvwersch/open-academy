# Pinned occurrence and field reconciliation, 2026-12-04

Compared the inventory from c447170d with evidence files in the current working tree. The baseline stores one selector per exercise and one per lesson field or knowledge-point field. A matching exercise ID is insufficient evidence for every nested hint, and a sentence about a whole summary does not identify its individual claims. Counts below are a dated snapshot while parallel reviews continue.

All 413 pinned knowledge-point IDs appear in their respective lesson records. All 121 lesson records mention the conclusion. At the snapshot, 93 attest to the closing summary with a common sentence, 14 others have a collective account without per-bullet locators, and 14 already name summary bullets or give explicit summary-to-passage references. The subsequent check for individual bullets belongs in the lesson maps.

Each of the 361 inline SVGs in assigned lessons has an authored aria-label. Existing lesson records document rendering and associate diagrams with their teaching passages. There are no separate YAML caption fields. This count does not certify every sentence surrounding a graphic. The eigen-svd custom visual has an additional learner-facing caption in apps/web/src/features/lessons/visuals/eigen-directions.tsx, checked independently in its [lesson record](lessons/eigen-svd.md).

The pinned exercises contain 248 hints on 181 exercises. Of these, 134 had a reveal row explicitly mentioning a hint at this snapshot. The 47 remaining exercise selectors below have no such row. An explicit field label is a coverage signal, and the cited row still needs substantive reasoning for its text.

| File | Exercise and one-based hint positions needing a field locator |
|---|---|
| content/exercises/attention.yaml | dx-tf-3/hints[1..2] |
| content/exercises/autodiff.yaml | ad-record-value/hints[1..2], ad-reverse-gradient/hints[1..2], ad-reverse-accumulate/hints[1..1], ad-reverse-robot/hints[1..2], ad-modes-forward-count/hints[1..1], ad-modes-reverse-count/hints[1..1] |
| content/exercises/backpropagation.yaml | bp-check-1/hints[1..2], bp-faded-1/hints[1..2] |
| content/exercises/computational-graphs.yaml | cg-mul-add/hints[1..1] |
| content/exercises/embeddings.yaml | dx-tf-2/hints[1..1], emb-lookup-table-basics/hints[1..1], embp-lookup-self-explain/hints[1..1], embp-table-size-template/hints[1..1], embp-grid-shape/hints[1..1], embp-why-not-ids/hints[1..1], embp-same-token/hints[1..1], embp-lookup-template/hints[1..1], embp-vocab-growth/hints[1..1], emb-onehot-product-basics/hints[1..1], embp-onehot-self-explain/hints[1..1], embp-onehot-write/hints[1..1], embp-onehot-entry-template/hints[1..1], embp-product-shape/hints[1..1], embp-two-ones/hints[1..1], embp-why-index/hints[1..1], embp-onehot-matrix/hints[1..1], emb-learned-similar-basics/hints[1..1], embp-similar-self-explain/hints[1..1], embp-dot-template/hints[1..1], embp-most-similar/hints[1..1], embp-cosine-compute/hints[1..1], embp-unused-row/hints[1..1], embp-same-vector-context/hints[1..1], embp-bigger-dot/hints[1..1], embp-robot-commands/hints[1..1], emb-explain-lookup/hints[1..1] |
| content/exercises/llm-evaluation.yaml | lev-accuracy-template/hints[1..2], lev-win-template/hints[1..2] |
| content/exercises/pretraining.yaml | ptp-window-predictions-template/hints[1..1], ptp-stream-windows-template/hints[1..2], ptp-compute-template/hints[1..1], ptp-gpu-days-template/hints[1..2], ptp-scaling-template/hints[1..2], ptp-budget-split-template/hints[1..2], ptp-fine-tune-ratio-template/hints[1..2] |
| content/exercises/pytorch-basics.yaml | ptb-loop-transfer/hints[1..2] |

Fourteen IDs contain an exact faded segment; six are assigned through a knowledge-point problem list. These are ordinary assessment records and their individual hints are included in the count above. Thirteen had both a blind and reveal row at this snapshot. The remaining exercise was backpropagation/bp-faded-1. No authored v3 knowledge point has a separate field called faded. This ID convention cannot identify every pedagogically scaffolded question.

Across all 4,796 exercise selectors, 1,174 lacked both phase rows and 42 had a blind row without a reveal row at the snapshot. Use `python3 docs/curriculum-evidence/question-coverage.py --missing` for the exact current list.

## Lesson summaries pending individual locators at the snapshot

- Summary attested by shared sentence; individual bullets have no separate locators: activation-functions, actor-critic, arithmetic-intensity, autodiff, autoencoders, backpropagation, bandits, bias-variance, chain-rule, classification-softmax, computational-graphs, continuous-actions, contrastive-learning, convolutions, cross-validation, debugging-training, decision-trees, deep-q-learning, derivatives, descriptive-statistics, diffusion-models, dot-product, dynamic-programming, ensembles, evaluation-metrics, experimental-design, exploration, fast-attention, feature-engineering, gans, gaussian-distribution, gaussian-mixtures, generalization, gpu-inference-basics, gradient-descent, gradients, images-as-tensors, imitation-learning, inference-metrics, information-theory, k-means, kernels, knn, kv-cache-compression, kv-cache, linear-regression, llm-serving, logistic-regression, loss-functions, lstm-gru, matrices, maximum-likelihood, mcts, mdp, ml-compilers, mlp-forward-pass, model-based-rl, momentum-adam, monte-carlo-td, naive-bayes, normal-equations, offline-rl, overfitting, partial-derivatives, pca, perceptron, policies-returns, policy-gradients, ppo, prefill-decode, probability-basics, pruning-distillation, pytorch-basics, q-learning, quantization-methods, quantization, regularization, request-scheduling, residual-connections, reward-design, rnns, sarsa, sgd-minibatch, simulation-for-rl, speculative-decoding, supervised-learning, svm, train-test-split, trust-regions, vaes, value-functions, vectors, weight-init-normalization.
- Summary may be reviewed collectively; per-bullet locators unconfirmed: autoregressive-lm, distributed-training, interpretability, llm-evaluation, lora, pretraining, prompting, retrieval-augmented-generation, reward-hacking, rl-verifiable-rewards, rlhf, sft, test-time-reasoning, tool-use-agents.

Subsequent independent review covered each of the 47 exercise selectors in the hint-gap table. [Hint evidence with exact exercise IDs](question-hints.md) records the reasoning. The two pretraining compute questions now state the dense-model approximation used by their hints. Coverage of the other exercises continues in their bank-level reviews.

## Follow-through on the summary gaps

The 107 named lessons now have 418 individually located closing bullets. Each row identifies the source YAML line and matching teaching passage, and records a derivation, worked example, counterexample or scope condition. Two additional unbulleted synthesis paragraphs in mdp and kv-cache-compression were checked separately. The other 14 lesson reports already identify closing claims with occurrence-specific evidence.

## Final lesson-field reconciliation

The 121 assigned lessons contain 250 prose paragraphs in their openings, 260 individual recap texts and 1,297 TLDR bullets across 413 knowledge points. The opening, recap and knowledge-point locator section in each corresponding lesson record identifies every occurrence. Each opening has a topic-specific check, the recap rows name the prerequisite and a derivation or counterexample, and the TLDR rows give each bullet's source line and a passage within the same knowledge point. These line pairs are navigation to the source-backed knowledge-point checks. A shared derivation often supports several bullets. They are not separate blind responses to each sentence.

Every one of the 361 assigned inline SVGs is indexed at its own opening tag and accessible description, with sample visible labels and the earlier knowledge-point diagram check. The displayed caption for the eigen-directions interactive has a separate calculation in the eigen-SVD record. The prior summary gap lists describe an earlier snapshot. All 107 listed lessons now have individual closing-claim evidence. Together with the 14 already mapped, this covers the summary field in all 121 lessons.

The six additional hard prerequisites have separate records for 22 knowledge points, 69 TLDR bullets, 7 recaps, 20 rendered diagrams with accessible descriptions and 23 closing bullets. The concept descriptions and objectives have a six-row supplement. [Mathematics catalog](math-concepts.md)

An independent Markdown parse of the evidence tree plus the factual-verification overview resolved 888 internal link occurrences in 424 Markdown files on 2026-12-04. All paths existed. There were no local fragment links in that snapshot. A second check of code-formatted literal paths to repository source files found no missing targets. External-source availability, illustrative CLI path placeholders and later additions to the evidence tree fall outside this link count.

The five-course lesson-field locator comparison found no unindexed opening, recap, TLDR or authored inline SVG in the 121 directly assigned lessons. Individual assessment phase and hint coverage uses its own current inventory.
