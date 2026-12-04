# Prerequisite sequence and terminology review

The five AI course outlines contain 122 topic occurrences and 121 unique topics. Their complete hard-prerequisite closure contains 127 topics. For the 121 assigned lessons, the catalog declares 231 direct hard links and 29 direct soft links. I independently traversed every hard link in the closure, checked a topological ordering, and matched declared direct prerequisites to the learner recap or step-specific prerequisite list across 413 knowledge points. Every direct hard link has at least one of these instructional references. The linked lesson records identify what the learner actually does with the underlying skill. These references show an instructional use; they cannot prove that every learner needs the same prerequisite.

## Course order and the actual prerequisite path

Numbering below gives one valid prerequisites-first sequence for the entire closure, breaking ties by first appearance in the AI outlines. A catalog listing alone cannot serve as a linear syllabus. Within each individual course all direct hard links whose endpoints are both listed point back to earlier lessons. Across courses, or into the separate mathematics course, the following direct links require visiting a topic outside the outline prefix.

| Required topic | Later task that uses it |
|---|---|
| inverses-linear-systems | normal-equations — Solving the Gram system and checking invertibility use linear systems. |
| bayes-rule | naive-bayes — The class posterior normalizes a joint likelihood times a prior. |
| eigen-svd | pca — The centered covariance matrix supplies the symmetric eigenproblem; both covariance and eigendirections are used. |
| covariance | pca — The centered covariance matrix supplies the symmetric eigenproblem; both covariance and eigendirections are used. |
| bayes-rule | gaussian-mixtures — The E-step applies Bayes’ rule to turn weighted component densities into posterior shares. |
| orthogonality-projections | eigen-svd — Orthogonal directions and a transpose-as-inverse justify the change of coordinates. |
| ppo | rlhf — The policy objective combines the reward model and reference penalty with PPO. |
| policy-gradients | rl-verifiable-rewards — Policy-gradient training updates sampled token probabilities using advantages. |
| reward-design | reward-hacking — Proxy reward and intended return come apart; reasoning about a reward function is essential. |

The six additional topics are Bayes’ rule, covariance, determinants, inverses and linear systems, rank and span, and orthogonality and projections. The engine’s compiled `academy prereqs rlhf --pack content` also returned the prerequisite-first chain with the training and policy-gradient passages available before the RLHF lesson. Subject navigation and a personalized scheduler can present different topological orders.

## Lesson-level edge ledger

Each hard ID is followed by the knowledge point IDs naming that skill as a step-specific prerequisite. “recap” identifies the linked, explained skill in the learner’s recap when its use is not separated into a step-specific link. The soft column records optional context. Topics brought in only by the transitive mathematical closure are marked accordingly.

| Position | Topic | Hard prerequisites and learner field | Soft prerequisites |
|---:|---|---|---|
| 1 | [what-is-ml](lessons/what-is-ml.md) | Entry topic | — |
| 2 | [supervised-learning](lessons/supervised-learning.md) | Entry topic | what-is-ml |
| 3 | [vectors](lessons/vectors.md) | Entry topic | — |
| 4 | [dot-product](lessons/dot-product.md) | vectors → dot-weighted-total, dot-arrow-alignment, dot-direction-only | — |
| 5 | [matrices](lessons/matrices.md) | dot-product → mat-rows-shapes, mat-matrix-products | — |
| 6 | [linear-regression](lessons/linear-regression.md) | dot-product → lr-add-contributions, lr-interpret-weights, lr-batch-predictions; matrices → lr-batch-predictions | supervised-learning |
| 7 | [derivatives](lessons/derivatives.md) | Entry topic | — |
| 8 | [loss-functions](lessons/loss-functions.md) | supervised-learning → loss-measure-misses; derivatives → loss-large-errors, loss-constant-choice | — |
| 9 | [partial-derivatives](lessons/partial-derivatives.md) | derivatives → pd-hold-fixed, pd-compute, pd-many-inputs | — |
| 10 | [chain-rule](lessons/chain-rule.md) | derivatives → cr-rates-multiply, cr-nested-formulas, cr-two-routes; partial-derivatives → cr-two-routes | — |
| 11 | [gradients](lessons/gradients.md) | partial-derivatives → grad-vector-of-partials, grad-points-uphill, grad-steepest-descent; vectors → grad-vector-of-partials, grad-points-uphill, grad-steepest-descent; dot-product → grad-points-uphill, grad-steepest-descent | — |
| 12 | [gradient-descent](lessons/gradient-descent.md) | gradients → gd-downhill-update, gd-training-loop; loss-functions → gd-price-gradients, gd-training-loop; linear-regression → gd-price-gradients, gd-training-loop | — |
| 13 | [feature-engineering](lessons/feature-engineering.md) | linear-regression → fe-one-hot, fe-polynomial; gradient-descent → fe-standardize | — |
| 14 | [train-test-split](lessons/train-test-split.md) | supervised-learning → tts-why-hold-out, tts-three-splits, tts-hyperparameters, tts-leakage; loss-functions → tts-why-hold-out, tts-leakage | gradient-descent |
| 15 | [probability-basics](lessons/probability-basics.md) | Entry topic | — |
| 16 | [descriptive-statistics](lessons/descriptive-statistics.md) | probability-basics → ds-average-wobble, ds-success-uncertainty, ds-compare-rates | — |
| 17 | [gaussian-distribution](lessons/gaussian-distribution.md) | probability-basics → gauss-centre-spread, gauss-bell-area, gauss-density-formula, gauss-small-effects; descriptive-statistics → gauss-centre-spread, gauss-bell-area, gauss-density-formula | — |
| 18 | [maximum-likelihood](lessons/maximum-likelihood.md) | probability-basics → mle-score-guess, mle-logs; gaussian-distribution → mle-gauss-centre, mle-mse; derivatives → mle-score-guess, mle-logs, mle-gauss-centre | — |
| 19 | [logistic-regression](lessons/logistic-regression.md) | linear-regression → lr-classification; gradient-descent → lr-gradient; probability-basics → lr-classification, lr-sigmoid, lr-binary-cross-entropy; chain-rule → lr-gradient | — |
| 20 | [information-theory](lessons/information-theory.md) | probability-basics → it-surprise, it-entropy, it-cross-entropy, it-kl; derivatives → it-surprise, it-entropy, it-cross-entropy, it-kl | — |
| 21 | [classification-softmax](lessons/classification-softmax.md) | logistic-regression → sm-gradient; information-theory → sm-cross-entropy | — |
| 22 | [evaluation-metrics](lessons/evaluation-metrics.md) | loss-functions → evm-numbers | train-test-split |
| 23 | [overfitting](lessons/overfitting.md) | train-test-split → ovf-flexibility, ovf-error-gap, ovf-learning-curves | — |
| 24 | [regularization](lessons/regularization.md) | overfitting → rg-strength; loss-functions → rg-penalty, rg-weight-decay, rg-strength, rg-l1; gradient-descent → rg-weight-decay, rg-l1 | — |
| 25 | [generalization](lessons/generalization.md) | train-test-split → gen-unseen-houses, gen-changed-source, gen-related-records | overfitting |
| 26 | [bias-variance](lessons/bias-variance.md) | overfitting → bv-flexibility-choice; descriptive-statistics → bv-error-parts | — |
| 27 | [cross-validation](lessons/cross-validation.md) | train-test-split → cv-rotate-folds, cv-average-errors, cv-choose-and-test; overfitting → cv-choose-and-test | — |
| 28 | [knn](lessons/knn.md) | vectors → knn-classify, knn-regression, knn-scaling-limits; supervised-learning → knn-classify, knn-regression; train-test-split → knn-choose-k, knn-scaling-limits | — |
| 29 | [decision-trees](lessons/decision-trees.md) | supervised-learning → dt-follow-tests, dt-grow-tree; information-theory → dt-score-split, dt-grow-tree; train-test-split → dt-grow-tree | — |
| 30 | [ensembles](lessons/ensembles.md) | decision-trees → ens-boosting; bias-variance → recap | — |
| 31 | [svm](lessons/svm.md) | linear-regression → svm-score-distance, svm-hard-margin, svm-soft-margin | logistic-regression, convex-optimization |
| 32 | [kernels](lessons/kernels.md) | matrices → kernels-validity | svm |
| 33 | [k-means](lessons/k-means.md) | vectors → km-score-groups, km-assign-update, km-compare-runs; what-is-ml → km-score-groups | — |
| 34 | [perceptron](lessons/perceptron.md) | dot-product → perc-score-and-step, perc-straight-boundary, perc-and-or-xor | linear-regression |
| 35 | [activation-functions](lessons/activation-functions.md) | perceptron → act-stacking-stays-straight, act-relu-sigmoid-tanh; derivatives → act-relu-sigmoid-tanh, act-slopes | — |
| 36 | [mlp-forward-pass](lessons/mlp-forward-pass.md) | activation-functions → mlp-layer-of-neurons, mlp-two-layers; matrices → mlp-layer-of-neurons, mlp-two-layers, mlp-shapes | — |
| 37 | [computational-graphs](lessons/computational-graphs.md) | chain-rule → cg-chaining-paths | — |
| 38 | [backpropagation](lessons/backpropagation.md) | computational-graphs → bp-why-backprop, bp-by-hand; mlp-forward-pass → bp-arrays; loss-functions → bp-why-backprop, bp-by-hand, bp-arrays; partial-derivatives → bp-checking | — |
| 39 | [autodiff](lessons/autodiff.md) | backpropagation → ad-reverse, ad-modes | — |
| 40 | [pytorch-basics](lessons/pytorch-basics.md) | autodiff → ptb-loss-optimizer, ptb-training-loop; gradient-descent → ptb-loss-optimizer, ptb-training-loop | — |
| 41 | [sgd-minibatch](lessons/sgd-minibatch.md) | gradient-descent → sgm-average-slopes, sgm-count-passes, sgm-choose-size | — |
| 42 | [momentum-adam](lessons/momentum-adam.md) | gradient-descent → mad-remember-slopes, mad-combine-update | sgd-minibatch |
| 43 | [weight-init-normalization](lessons/weight-init-normalization.md) | backpropagation → wi-depth-chain; gradient-descent → wi-depth-chain; descriptive-statistics → wi-layer-norm, wi-batch-norm | — |
| 44 | [debugging-training](lessons/debugging-training.md) | sgd-minibatch → dbt-loss-curves, dbt-tiny-batch; overfitting → dbt-symptoms; pytorch-basics → recap; regularization → dbt-grad-check | — |
| 45 | [experimental-design](lessons/experimental-design.md) | train-test-split → ed-baseline, ed-one-change, ed-ablation, ed-seeds | — |
| 46 | [images-as-tensors](lessons/images-as-tensors.md) | matrices → iat-pixels-grid, iat-channels-layout | — |
| 47 | [convolutions](lessons/convolutions.md) | images-as-tensors → conv-slide, conv-size, conv-channels, conv-pool; mlp-forward-pass → conv-channels, conv-pool | — |
| 48 | [residual-connections](lessons/residual-connections.md) | backpropagation → residual-trace-slope; weight-init-normalization → residual-add-correction | convolutions |
| 49 | [autoencoders](lessons/autoencoders.md) | mlp-forward-pass → ae-encode-decode, ae-sizes; images-as-tensors → ae-encode-decode, ae-reconstruction, ae-sizes, ae-latent-space; loss-functions → ae-reconstruction | — |
| 50 | [rnns](lessons/rnns.md) | mlp-forward-pass → rnns-state, rnns-backward; backpropagation → rnns-backward, rnns-distance | — |
| 51 | [lstm-gru](lessons/lstm-gru.md) | rnns → lstm-gru-gradient-path, lstm-gru-leaky-state, lstm-gru-lstm-cell, lstm-gru-gru-state | — |
| 52 | [contrastive-learning](lessons/contrastive-learning.md) | autoencoders → cl-pairs; dot-product → cl-similarity, cl-clip; classification-softmax → cl-loss, cl-clip | — |
| 53 | [vaes](lessons/vaes.md) | autoencoders → vae-probabilistic-model; maximum-likelihood → vae-training-bound; information-theory → vae-training-bound, vae-gaussian-penalty; gaussian-distribution → vae-sample-a-code, vae-gaussian-penalty | — |
| 54 | [gans](lessons/gans.md) | mlp-forward-pass → gan-two-networks; logistic-regression → gan-two-networks, gan-minimax-game, gan-alternating-training, gan-training-failures; backpropagation → gan-alternating-training, gan-training-failures | — |
| 55 | [diffusion-models](lessons/diffusion-models.md) | gaussian-distribution → diff-forward-process, diff-closed-form-jump, diff-reverse-sampling; vectors → diff-forward-process, diff-noise-prediction, diff-reverse-sampling; loss-functions → diff-noise-prediction | vaes |
| 56 | [tokenization](lessons/tokenization.md) | Entry topic | — |
| 57 | [embeddings](lessons/embeddings.md) | tokenization → emb-lookup-table; matrices → emb-lookup-table, emb-onehot-product | — |
| 58 | [attention](lessons/attention.md) | dot-product → attn-score-matches, attn-mix-values; classification-softmax → attn-make-weights, attn-mix-values | embeddings |
| 59 | [multi-head-attention](lessons/multi-head-attention.md) | attention → mha-heads, mha-shapes | embeddings |
| 60 | [positional-encoding](lessons/positional-encoding.md) | attention → pe-reordering, pe-rotate-position; embeddings → pe-reordering, pe-add-position | — |
| 61 | [transformer-block](lessons/transformer-block.md) | multi-head-attention → tb-stack; weight-init-normalization → tb-residual, tb-pre-norm, tb-stack; mlp-forward-pass → tb-two-sublayers, tb-stack | positional-encoding |
| 62 | [causal-masking](lessons/causal-masking.md) | attention → cm-hide-future, cm-mask-scores | — |
| 63 | [encoder-decoder](lessons/encoder-decoder.md) | transformer-block → ed-read-both-sides, ed-read-separate-input; causal-masking → ed-read-both-sides, ed-continue-text, ed-read-separate-input | — |
| 64 | [autoregressive-lm](lessons/autoregressive-lm.md) | causal-masking → alm-teacher-forcing; classification-softmax → alm-next-token, alm-teacher-forcing | transformer-block |
| 65 | [perplexity](lessons/perplexity.md) | autoregressive-lm → ppl-score-tokens, ppl-compare-models; information-theory → ppl-score-tokens, ppl-compare-models | — |
| 66 | [mixture-of-experts](lessons/mixture-of-experts.md) | transformer-block → moe-count; classification-softmax → moe-choose, moe-balance | — |
| 67 | [pretraining](lessons/pretraining.md) | autoregressive-lm → pt-training-data, pt-training-pipeline; tokenization → pt-training-data; backpropagation → pt-training-compute | — |
| 68 | [distributed-training](lessons/distributed-training.md) | pretraining → dt-memory, dt-data, dt-shard, dt-model; momentum-adam → dt-memory, dt-shard; sgd-minibatch → dt-data | — |
| 69 | [sft](lessons/sft.md) | pretraining → recap | — |
| 70 | [reward-models](lessons/reward-models.md) | logistic-regression → rm-bradley-terry, rm-preference-loss | sft |
| 71 | [llm-evaluation](lessons/llm-evaluation.md) | evaluation-metrics → lev-clean-benchmarks, lev-pairwise-scores; train-test-split → lev-clean-benchmarks | sft |
| 72 | [prompting](lessons/prompting.md) | autoregressive-lm → pr-task-in-prompt, pr-few-shot, pr-score-options; pretraining → pr-task-in-prompt, pr-few-shot, pr-limits | — |
| 73 | [retrieval-augmented-generation](lessons/retrieval-augmented-generation.md) | dot-product → rag-find-passages, rag-use-passages; prompting → rag-use-passages | embeddings |
| 74 | [tool-use-agents](lessons/tool-use-agents.md) | prompting → tool-use-choose-call; sft → tool-use-choose-call, tool-use-return-result, tool-use-plan-next | — |
| 75 | [interpretability](lessons/interpretability.md) | transformer-block → interp-read-score, interp-test-head; attention → interp-head-write | — |
| 76 | [inference-metrics](lessons/inference-metrics.md) | autoregressive-lm → infm-batching | — |
| 77 | [prefill-decode](lessons/prefill-decode.md) | autoregressive-lm → pd-request-phases, pd-temperature, pd-top-k; inference-metrics → pd-request-phases | — |
| 78 | [arithmetic-intensity](lessons/arithmetic-intensity.md) | matrices → ai-count-work-bytes, ai-weight-reuse | prefill-decode |
| 79 | [gpu-inference-basics](lessons/gpu-inference-basics.md) | arithmetic-intensity → gib-model-memory, gib-memory-hierarchy, gib-decode-bound; inference-metrics → gib-memory-hierarchy, gib-decode-bound | — |
| 80 | [kv-cache](lessons/kv-cache.md) | prefill-decode → kvc-reuse, kvc-prefix; multi-head-attention → kvc-heads, kvc-memory; gpu-inference-basics → kvc-memory | — |
| 81 | [fast-attention](lessons/fast-attention.md) | arithmetic-intensity → fa-standard-traffic, fa-fused-kernel; gpu-inference-basics → fa-standard-traffic, fa-fused-kernel, fa-running-max; attention → fa-standard-traffic, fa-fused-kernel, fa-online-softmax; prefill-decode → fa-running-max | — |
| 82 | [quantization](lessons/quantization.md) | gpu-inference-basics → qz-memory-speed, qz-formats; descriptive-statistics → qz-quality | — |
| 83 | [kv-cache-compression](lessons/kv-cache-compression.md) | kv-cache → kvcc-budget, kvcc-heads, kvcc-bits, kvcc-window; quantization → kvcc-bits | — |
| 84 | [quantization-methods](lessons/quantization-methods.md) | quantization → qzm-training, qzm-groups, qzm-split | — |
| 85 | [speculative-decoding](lessons/speculative-decoding.md) | prefill-decode → sd-expected-speed, sd-exact-sampling; arithmetic-intensity → sd-draft-check, sd-expected-speed; kv-cache → sd-draft-check; tokenization → sd-draft-check | — |
| 86 | [llm-serving](lessons/llm-serving.md) | kv-cache → lsv-paging, lsv-prefill; inference-metrics → lsv-batching, lsv-prefill | mixture-of-experts |
| 87 | [request-scheduling](lessons/request-scheduling.md) | llm-serving → rs-admission, rs-preemption, rs-latency; inference-metrics → rs-preemption, rs-latency | — |
| 88 | [ml-compilers](lessons/ml-compilers.md) | fast-attention → mlc-record-graph, mlc-fuse-elementwise, mlc-autotune; gpu-inference-basics → mlc-fuse-elementwise, mlc-autotune; computational-graphs → mlc-record-graph, mlc-egraph | — |
| 89 | [pruning-distillation](lessons/pruning-distillation.md) | inference-metrics → prn-structure; classification-softmax → prn-temperature, prn-student; prefill-decode → prn-temperature; mlp-forward-pass → prn-magnitude, prn-structure | — |
| 90 | [mdp](lessons/mdp.md) | probability-basics → mdp-transitions | — |
| 91 | [policies-returns](lessons/policies-returns.md) | mdp → pr-choose-actions, pr-add-rewards, pr-weight-delay | — |
| 92 | [value-functions](lessons/value-functions.md) | policies-returns → vf-state-value, vf-action-value, vf-bellman-expectation, vf-bellman-optimality | — |
| 93 | [dynamic-programming](lessons/dynamic-programming.md) | value-functions → dp-evaluate, dp-improve, dp-maximize | — |
| 94 | [monte-carlo-td](lessons/monte-carlo-td.md) | value-functions → mc-td-mc-prediction, mc-td-incremental-mc, mc-td-td0-update, mc-td-compare-mc-td | — |
| 95 | [q-learning](lessons/q-learning.md) | value-functions → ql-q-table, ql-update-rule, ql-explore, ql-full-run | — |
| 96 | [sarsa](lessons/sarsa.md) | q-learning → sarsa-next-action, sarsa-policy-targets, sarsa-carry-action | monte-carlo-td |
| 97 | [exploration](lessons/exploration.md) | policies-returns → xpl-epsilon-greedy, xpl-entropy-bonus | — |
| 98 | [bandits](lessons/bandits.md) | exploration → bandits-arm-values, bandits-add-bonus, bandits-run-round | — |
| 99 | [model-based-rl](lessons/model-based-rl.md) | q-learning → dyna-environment-model, dyna-real-and-simulated, dyna-wrong-model | dynamic-programming |
| 100 | [mcts](lessons/mcts.md) | model-based-rl → mcts-grow-tree; bandits → mcts-score-edges, mcts-back-up | — |
| 101 | [deep-q-learning](lessons/deep-q-learning.md) | q-learning → dqn-q-network, dqn-replay, dqn-target-network, dqn-training-loop; exploration → dqn-q-network, dqn-training-loop; gradient-descent → dqn-target-network | pytorch-basics |
| 102 | [policy-gradients](lessons/policy-gradients.md) | policies-returns → pg-score, pg-baseline; gradient-descent → pg-score, pg-reinforce, pg-baseline; chain-rule → pg-log-trick; maximum-likelihood → pg-reinforce | — |
| 103 | [actor-critic](lessons/actor-critic.md) | policy-gradients → ac-policy-update, ac-value-update; monte-carlo-td → ac-one-step, ac-value-update | — |
| 104 | [continuous-actions](lessons/continuous-actions.md) | policy-gradients → ca-gaussian-policy, ca-mean-gradient, ca-spread-gradient; gaussian-distribution → ca-gaussian-policy, ca-log-density | — |
| 105 | [trust-regions](lessons/trust-regions.md) | policy-gradients → trpo-score; information-theory → trpo-kl, trpo-search | — |
| 106 | [ppo](lessons/ppo.md) | policy-gradients → ppo-advantage, ppo-ratio, ppo-clip; value-functions → ppo-advantage, ppo-gae; actor-critic → ppo-advantage | — |
| 107 | [rlhf](lessons/rlhf.md) | reward-models → rlhf-kl-reward, rlhf-pipeline; ppo → rlhf-pipeline; information-theory → rlhf-kl-average; sft → rlhf-kl-reward, rlhf-pipeline | — |
| 108 | [dpo](lessons/dpo.md) | rlhf → dpo-best-policy, dpo-loss, dpo-vs-rlhf | — |
| 109 | [rl-verifiable-rewards](lessons/rl-verifiable-rewards.md) | policy-gradients → rlvr-group-advantage; rlhf → rlvr-checker, rlvr-reward-code, rlvr-grpo-update | sft |
| 110 | [test-time-reasoning](lessons/test-time-reasoning.md) | rl-verifiable-rewards → ttr-write-the-steps, ttr-vote-on-answers, ttr-spend-a-budget | prompting |
| 111 | [reward-design](lessons/reward-design.md) | mdp → rd-sparse, rd-shaping, rd-hacking | — |
| 112 | [reward-hacking](lessons/reward-hacking.md) | rlhf → rh-overopt, rh-signs, rh-defences; reward-design → rh-proxy, rh-overopt, rh-signs | — |
| 113 | [imitation-learning](lessons/imitation-learning.md) | supervised-learning → il-train-from-expert, il-aggregate-data; policies-returns → il-train-from-expert, il-trace-mistakes | — |
| 114 | [offline-rl](lessons/offline-rl.md) | q-learning → orl-fixed-log, orl-limit-actions | imitation-learning |
| 115 | [simulation-for-rl](lessons/simulation-for-rl.md) | mdp → sim-reset-step, sim-interaction-loop, sim-vector-envs, sim-to-real | — |
| 116 | bayes-rule (math prerequisite) | probability-basics → bayes-joint, bayes-marginal, bayes-conditional, bayes-update | — |
| 117 | [naive-bayes](lessons/naive-bayes.md) | bayes-rule → nb-score-classes | logistic-regression |
| 118 | [gaussian-mixtures](lessons/gaussian-mixtures.md) | k-means → gmm-responsibility; gaussian-distribution → gmm-density; maximum-likelihood → gmm-refit, gmm-cycle; bayes-rule → gmm-responsibility | — |
| 119 | covariance (math prerequisite) | descriptive-statistics → cov-sample, cov-correlation, cov-matrix; matrices → cov-matrix | — |
| 120 | determinants (math prerequisite) | matrices → det-area-orientation, det-two-by-two, det-zero-collapse, det-pivots | — |
| 121 | inverses-linear-systems (math prerequisite) | determinants → inv-identity-inverse, inv-elimination | — |
| 122 | [normal-equations](lessons/normal-equations.md) | linear-regression → ne-stack-predictions; inverses-linear-systems → ne-solve-and-check; gradients → ne-zero-loss-slopes; supervised-learning → ne-stack-predictions | — |
| 123 | rank-span (math prerequisite) | inverses-linear-systems → rsp-span, rsp-independence-rank, rsp-solutions | — |
| 124 | orthogonality-projections (math prerequisite) | rank-span → orth-least-squares | — |
| 125 | [eigen-svd](lessons/eigen-svd.md) | matrices → eig-stretch-directions, eig-find-eigenvalues, eig-svd-three-moves; orthogonality-projections → eig-svd-three-moves, eig-low-rank | — |
| 126 | [pca](lessons/pca.md) | eigen-svd → pca-first-component, pca-choose-k; covariance → pca-centre-covariance | — |
| 127 | [lora](lessons/lora.md) | eigen-svd → lora-count-savings; gradient-descent → lora-frozen-change; backpropagation → lora-merge | sft |

## Earlier coverage of registered terminology

I searched all 306 registered term patterns across the objective, recap, introduction, step title, TLDR, explanation, worked example and closing summary of each assigned lesson. An independent scan found 717 distinct lesson/term pairs spanning 284 term IDs. For the ordinary teaching passages the registered introducer is the current lesson or a hard ancestor. The six additional matches without a hard introducer were all in optional recaps: overfitting in generalization, sigmoid and convexity in SVM, convolution in residual connections, VAE in diffusion, and TD(0) in SARSA. Each recap gives its own short explanation, and the essential calculation can be performed without completing that optional lesson. A registry pattern cannot recognize every paraphrase or certify the pedagogical quality of a definition.

The following rows identify the specific introductions that precede subsequent uses. Each ID on the right names a registered term actually matched in the source lesson named on the left. Where more than one concept can introduce the term, only an introducer in the reviewed prerequisite closure is listed.

| Introducing lesson | Registered terms and first matched teaching step |
|---|---|
| what-is-ml | imitation-learning (ml-to-robots), behaviour-cloning (ml-to-robots) |
| supervised-learning | sum (sl-training-loss), argmin (sl-training-loss), mse (sl-training-loss), training-label (sl-inputs-targets) |
| vectors | real-space (vec-points-moves), sum (vec-length-distance) |
| dot-product | cosine-similarity (dot-direction-only), scalar-projection (dot-arrow-alignment) |
| matrices | transpose (mat-matrix-products), matrix (mat-rows-shapes), matrix-shape-notation (mat-rows-shapes) |
| linear-regression | ones-vector (lr-batch-predictions) |
| derivatives | limit (der-speed-at-instant), exp (der-exp-log), ln (der-exp-log), log-product-rule (der-exp-log), log-change-of-base (der-exp-log), leibniz-derivative (der-power-rule), stationary-point (der-power-rule), ln-exp-inverse (der-exp-log) |
| loss-functions | mse (loss-measure-misses), mae (loss-measure-misses) |
| partial-derivatives | partial (pd-hold-fixed) |
| chain-rule | composition (cr-nested-formulas), chain-rule-idea (cr-rates-multiply) |
| gradients | nabla (grad-vector-of-partials), zero-gradient-extremum (grad-points-uphill) |
| gradient-descent | learning-rate (gd-downhill-update), mse-batch-gradient (gd-training-loop), prediction-residual-vector (gd-training-loop), shifted-square-slope (gd-step-size), gradient-descent-weight-update (gd-step-size) |
| feature-engineering | standardizing-feature-columns (fe-standardize), one-hot-encoding (fe-one-hot), polynomial-features (fe-polynomial) |
| train-test-split | learning-rate (tts-hyperparameters), hyperparameter (tts-hyperparameters) |
| probability-basics | event-probability (pb-events), joint-probability (pb-conditional), independent-product-rule (pb-conditional), probability-weighted-average (pb-expectation) |
| descriptive-statistics | normal-curve (ds-average-wobble), exact-interval (ds-success-uncertainty), success-rate-se (ds-average-wobble), variance (ds-centre-spread), standard-error (ds-average-wobble) |
| gaussian-distribution | exp (gauss-density-formula), sigma (gauss-centre-spread) |
| maximum-likelihood | mse (mle-mse), sigma (mle-gauss-centre) |
| logistic-regression | sigmoid (lr-sigmoid), sigma (lr-sigmoid), cross-entropy (lr-binary-cross-entropy) |
| information-theory | cross-entropy (it-cross-entropy) |
| classification-softmax | softmax (sm-softmax) |
| evaluation-metrics | multiclass-recall (evm-catch) |
| overfitting | overfitting (ovf-flexibility), model-checkpoint (ovf-learning-curves) |
| regularization | regularization (rg-strength), probability-weighted-average (rg-strength), neural-network-unit (rg-strength), dropout-output-rescaling (rg-strength), dropout (rg-strength) |
| generalization | distribution-shift (gen-changed-source) |
| bias-variance | expectation-notation (bv-error-parts), bias-variance-tradeoff (bv-flexibility-choice), observation-noise (bv-error-parts), irreducible-error (bv-error-parts), expected-test-mse (bv-error-parts) |
| cross-validation | cross-validation (cv-rotate-folds), leave-one-out-cross-validation (cv-average-errors) |
| decision-trees | decision-tree-information-gain (dt-score-split), recursive-binary-splitting (dt-grow-tree), decision-tree-pruning (dt-grow-tree) |
| ensembles | bootstrap-sample (ens-bagging), bagging (ens-bagging), out-of-bag (ens-oob), random-forest (ens-forest), boosting (ens-boosting), split-feature-importance (ens-bagging) |
| svm | svm-margins (svm-score-distance), svm-support-vectors (svm-hard-margin), svm-margin-rules (svm-hard-margin), hinge-loss (svm-soft-margin) |
| kernels | exp (kernels-nearby-scores), ln (kernels-nearby-scores), kernel-feature-map (kernels-dot-products), kernel-trick (kernels-dot-products), linear-kernel (kernels-dot-products), quadratic-polynomial-kernel (kernels-dot-products), gaussian-kernel (kernels-nearby-scores), kernel-matrix (kernels-validity), positive-semidefinite (kernels-validity), svm-support-vectors (kernels-nearby-scores), positive-semidefiniteness (kernels-validity) |
| k-means | k-means-objective (km-score-groups) |
| perceptron | phi (perc-score-and-step), hyperplane (perc-straight-boundary), neural-network-unit (perc-score-and-step) |
| activation-functions | sigmoid (act-relu-sigmoid-tanh), relu (act-relu-sigmoid-tanh), sigma (act-relu-sigmoid-tanh), flat-activation-no-update (act-relu-sigmoid-tanh) |
| mlp-forward-pass | neural-network-unit (mlp-layer-of-neurons) |
| backpropagation | hadamard (bp-arrays), indicator (bp-arrays), finite-difference-rounding (bp-checking), backprop-local-slope (bp-why-backprop), backpropagation-idea (bp-why-backprop) |
| weight-init-normalization | independent-weight-draws (wi-init-scale), cross-term-cancellation-in-average (wi-init-scale), layernorm-gain-shift (wi-layer-norm), layernorm (wi-layer-norm), gradient-growth-over-depth (wi-depth-chain) |
| images-as-tensors | reshape-versus-transpose (iat-channels-layout) |
| convolutions | cnn (conv-slide) |
| residual-connections | residual-block (residual-add-correction), residual-shortcuts (residual-add-correction) |
| autoencoders | training-label (ae-reconstruction) |
| rnns | recurrent-network (rnns-backward), recurrent-hidden-state (rnns-state), unrolling-recurrence (rnns-state), backpropagation-through-time (rnns-backward), gradient-growth-over-depth (rnns-distance), gradient-clipping (rnns-distance), truncated-bptt (rnns-distance) |
| lstm-gru | gradient-norm-clipping (lstm-gru-gradient-path), leaky-unit (lstm-gru-leaky-state), lstm-cell (lstm-gru-lstm-cell), gru (lstm-gru-gru-state) |
| contrastive-learning | nt-xent-loss (cl-similarity), projection-head (cl-similarity), zero-shot-classification (cl-clip) |
| vaes | bayes-rule (vae-probabilistic-model), variational-autoencoder (vae-training-bound), vae-posterior (vae-probabilistic-model), marginal-likelihood (vae-probabilistic-model), elbo (vae-training-bound), expectation-notation (vae-training-bound), gaussian-notation (vae-sample-a-code), gaussian-reparameterization (vae-sample-a-code), gaussian-kl (vae-gaussian-penalty) |
| gans | expectation-notation (gan-minimax-game), second-derivative (gan-minimax-game) |
| tokenization | bpe-overlapping-pairs (tok-bpe-merges) |
| embeddings | one-hot-token-vector (emb-onehot-product), one-hot-token-matrix (emb-onehot-product) |
| multi-head-attention | reshape-versus-transpose (mha-shapes) |
| positional-encoding | permutation-equivariance (pe-reordering), positional-encoding (pe-add-position) |
| transformer-block | softmax-subtract-max (tb-stack), tied-embedding-weights (tb-stack), variance (tb-pre-norm) |
| causal-masking | causal-mask (cm-hide-future), causal-mask-value (cm-mask-scores), shifted-next-token-targets (cm-mask-scores) |
| encoder-decoder | bidirectional-self-attention (ed-read-both-sides), masked-language-modeling (ed-read-both-sides), cross-attention (ed-read-separate-input) |
| autoregressive-lm | token-prefix (alm-next-token), uniform-token-sampling (alm-sampling), greedy-lowest-id-tie-break (alm-sampling) |
| perplexity | held-out-test-text (ppl-compare-models), perplexity (ppl-score-tokens), development-set (ppl-compare-models) |
| mixture-of-experts | expert-router (moe-choose), top-k-routing (moe-choose), load-balancing-loss (moe-balance) |
| pretraining | model-checkpoint (pt-training-pipeline), held-out-test-text (pt-scaling-laws), development-set (pt-scaling-laws) |
| distributed-training | training-model-state (dt-memory), optimizer-state (dt-memory), mixed-precision (dt-memory), master-weight (dt-memory), data-parallelism (dt-data), all-reduce (dt-data), reduce-scatter (dt-data), all-gather (dt-data), zero-stages (dt-shard), fully-sharded-data-parallelism (dt-shard), model-parallelism (dt-model), tensor-parallelism (dt-model), pipeline-parallelism (dt-model), microbatch (dt-model), pipeline-bubble (dt-model), gpipe (dt-model) |
| sft | supervised-fine-tuning (sft-example-responses), chat-template (sft-example-responses), response-only-loss-masking (sft-response-loss) |
| prompting | zero-shot-classification (pr-task-in-prompt) |
| retrieval-augmented-generation | dense-retrieval (rag-find-passages) |
| tool-use-agents | language-model-tool-call (tool-use-choose-call), language-model-tool-observation (tool-use-return-result), react-agent-method (tool-use-plan-next) |
| interpretability | mechanistic-interpretability (interp-head-write), attention-circuit-paths (interp-head-write), matrix-map-linearity (interp-head-write), dot-product-distributivity (interp-read-score), attention-only-transformer (interp-head-write), residual-stream (interp-read-score), unembedding (interp-read-score), zero-ablation (interp-test-head), logit-gap (interp-test-head) |
| inference-metrics | post-first-token-rate (infm-one-request) |
| prefill-decode | softmax-subtract-max (pd-temperature) |
| kv-cache | kv-cache-idea (kvc-reuse), grouped-query-attention (kvc-heads) |
| fast-attention | gpu-thread-group (fa-fused-kernel) |
| quantization | perplexity (qz-quality) |
| kv-cache-compression | kv-cache-compression (kvcc-budget), kv-cache-quantization (kvcc-bits), gqa-uptraining (kvcc-heads), attention-sink (kvcc-window), sliding-window-attention (kvcc-window), streamingllm (kvcc-window) |
| quantization-methods | post-training-quantization (qzm-training), quantization-aware-training (qzm-training), group-wise-quantization (qzm-groups), gptq (qzm-training), calibration-examples (qzm-training), activation-outliers (qzm-split), llm-int8 (qzm-split), mixed-precision (qzm-split) |
| llm-serving | expert-router (lsv-parallel), tensor-parallelism (lsv-parallel) |
| request-scheduling | request-admission (rs-admission), request-preemption (rs-preemption), service-level-objective (rs-latency) |
| ml-compilers | graph-break (mlc-record-graph) |
| pruning-distillation | magnitude-pruning (prn-magnitude), two-four-sparsity (prn-structure), knowledge-distillation (prn-temperature) |
| mdp | markov-property (mdp-task) |
| policies-returns | policy-probability (pr-choose-actions), return-to-go (pr-add-rewards), endless-geometric-series (pr-weight-delay) |
| value-functions | value-iteration (vf-bellman-optimality) |
| dynamic-programming | iterative-policy-evaluation (dp-evaluate), policy-improvement (dp-improve), generalized-policy-iteration (dp-maximize), policy-iteration (dp-improve), value-iteration (dp-maximize) |
| monte-carlo-td | one-step-td-prediction (mc-td-td0-update) |
| q-learning | python-random-seed (ql-full-run), learning-rate (ql-update-rule), behaviour-policy (ql-explore) |
| sarsa | behaviour-policy (sarsa-policy-targets), on-policy-control (sarsa-policy-targets) |
| bandits | ln (bandits-add-bonus), multi-armed-bandit (bandits-arm-values), stationary-bandit (bandits-arm-values), ucb (bandits-add-bonus) |
| model-based-rl | dyna-q (dyna-real-and-simulated), rl-environment-model (dyna-environment-model), rl-outcome-models (dyna-environment-model) |
| mcts | bayes-rule (mcts-score-edges), policy-rollout (mcts-back-up), puct (mcts-score-edges) |
| deep-q-learning | experience-replay (dqn-replay), target-network (dqn-target-network) |
| policy-gradients | policy-log-derivative-trick (pg-log-trick), policy-rollout (pg-reinforce), on-policy-control (pg-baseline) |
| actor-critic | actor-critic-method (ac-one-step), state-value-td-error (ac-one-step), one-step-return (ac-one-step), episode-discount-weight (ac-policy-update), n-step-target (ac-one-step) |
| trust-regions | estimated-advantage (trpo-score), surrogate-objective (trpo-score), trpo-trust-region (trpo-kl), backtracking-line-search (trpo-search) |
| ppo | ppo-clip-objective (ppo-clip), estimated-advantage (ppo-advantage), on-policy-control (ppo-ratio), surrogate-objective (ppo-ratio) |
| rl-verifiable-rewards | grpo (rlvr-group-advantage), group-relative-advantage (rlvr-group-advantage) |
| test-time-reasoning | chain-of-thought (ttr-write-the-steps), self-consistency (ttr-vote-on-answers), generation-budget (ttr-spend-a-budget), verifier-guided-selection (ttr-spend-a-budget) |
| reward-hacking | reward-over-optimisation (rh-overopt), sycophancy (rh-signs), reward-model-ensemble (rh-defences), goodharts-law (rh-overopt), proxy-reward (rh-proxy), best-of-n-sampling (rh-proxy), stronger-judge (rh-signs) |
| imitation-learning | imitation-learning (il-train-from-expert), behaviour-cloning (il-train-from-expert), state-distribution-shift (il-trace-mistakes), compounding-errors (il-trace-mistakes), action-error-rate (il-train-from-expert), policy-rollout (il-aggregate-data), dagger (il-aggregate-data), distribution-shift (il-trace-mistakes) |
| offline-rl | behaviour-cloning (orl-limit-actions), behaviour-policy (orl-fixed-log), distribution-shift (orl-fixed-log), offline-policy-constraint (orl-limit-actions), batch-constrained-q-learning (orl-limit-actions), conservative-q-learning (orl-limit-actions), bootstrapping-error-accumulation-reduction (orl-limit-actions), off-policy-evaluation (orl-reweight-log), importance-sampling (orl-reweight-log) |
| simulation-for-rl | sim-to-real-gap (sim-to-real), rl-observation (sim-reset-step), domain-randomisation (sim-to-real) |
| bayes-rule | joint-distribution (bayes-joint), marginalisation (bayes-marginal), conditional-distribution (bayes-conditional), bayes-rule (bayes-update) |
| naive-bayes | naive-bayes-classifier (nb-within-class), conditional-independence (nb-within-class), laplace-smoothing (nb-learn-counts) |
| gaussian-mixtures | gaussian-mixture (gmm-density), mixture-responsibility (gmm-responsibility), expectation-maximisation (gmm-responsibility), em-log-likelihoods (gmm-cycle) |
| determinants | determinant (det-area-orientation), det-pivot-rule (det-pivots), row-operations (det-pivots), pivot (det-pivots) |
| inverses-linear-systems | row-operations (inv-elimination), augmented-matrix (inv-elimination), back-substitution (inv-elimination) |
| normal-equations | normal-equations (ne-zero-loss-slopes), prediction-residual-vector (ne-stack-predictions) |
| rank-span | pivot (rsp-independence-rank), matrix-distributes (rsp-solutions) |
| orthogonality-projections | normal-equations (orth-least-squares) |
| eigen-svd | discriminant (eig-find-eigenvalues), low-rank-approximation (eig-low-rank) |
| pca | principal-component (pca-first-component), proportion-of-variance-explained (pca-choose-k), scree-plot (pca-choose-k) |
| lora | lora-rank (lora-two-thin-matrices), lora-weight-update (lora-two-thin-matrices), lora-adapter (lora-merge) |

## Workflow controls

Initialized a new course pack with the compiled CLI, replaced the scaffold curriculum with a copy of the actual authored curriculum, and ran the compiled `academy check` after each independent change. The initial pack returned exit 0 with 133 topics, 133 lessons, 5,267 questions and six courses. Adding dot-product as a prerequisite of vectors returned exit 1, naming both affected course orders and the cycle dot-product → vectors → dot-product. After restoring that edge, adding “We assume the normal equations here” to the first vector explanation returned exit 1 and named the missing normal-equations or orthogonality-projections introducer. Neither controlled mutation touched the curriculum in the working tree.

The graph controls and terminology search establish structural consistency for the named fields and patterns. Exercise response correctness, figures, project tasks and research-paper claims have separate evidence records.

The six hard prerequisites whose IDs are absent from the five course outlines were subsequently reviewed as delivered lesson content. Their concept and lesson maps cover Bayes’ rule, covariance, determinants, inverses and linear systems, rank and span, and orthogonality and projections. These extend the reviewed hard closure to 127 topics. Optional recap links do not enlarge the hard closure. [Additional mathematics records](math-concepts.md)
