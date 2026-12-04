# AI curriculum factual verification

The [current evidence ledger](curriculum-evidence/README.md) covers 4,796 exercises in the five AI course outlines and 243 exercises in six additional mathematics prerequisites. It links the saved learner answers, revealed-field reviews, lesson passages, paper comparisons and lab checks. The sections below preserve the earlier snapshots and their original counts.

The factual review used the curriculum at `beec002e` with the corrections in this change. The counts in the table describe that snapshot. The review covers the five courses whose curriculum subject is AI, including their shared mathematics, project reflections and assigned paper guides. The course outlines contain 121 distinct topics, 413 distinct lesson steps and 4,786 exercise records. One topic appears in two courses, so the course rows count it twice.

| Course | Topics | Steps | Exercises | Assigned papers | Runnable projects |
| --- | ---: | ---: | ---: | ---: | ---: |
| Machine Learning Foundations | 37 | 125 | 1,475 | 5 | 2 |
| Deep Learning | 23 | 81 | 912 | 6 | 2 |
| Reinforcement Learning | 21 | 72 | 834 | 2 | 1 |
| Transformers and LLMs | 27 | 87 | 1,006 | 6 | 2 |
| LLM Inference | 14 | 51 | 585 | 2 | 0 |

## What was checked

- **Exercise history.** A field-by-field comparison of each parsed exercise with the previously reviewed revision found 4,765 identical records and 21 changed records. The comparison includes prompts, accepted answers, options, distractor feedback, solutions and rubrics. The changed records received targeted review. Earlier reviewers documented their item-level work in the [audit series ending in PR 440](https://github.com/Jonathanvwersch/open-academy/pull/440).
- **Calculations and grading.** Independently derived answer scripts were run again on current content and the production grader. A separate sweep enumerated 2,864,988 legal parameter combinations across all 493 AI exercise templates, checking for invalid values, tolerance problems and wrong answers that received credit. This sweep establishes consistency with the authored expressions. The independent calculations are what test whether an expression answers its stem.
- **Foundations and Deep Learning.** Fresh reviewers examined lesson summaries and sampled question wording across all 59 distinct topics. Current checks also included 778 Foundations exercises in 19 topics using earlier independent solutions, 123 fixed Deep Learning numeric answers and both courses’ full template domains. Additional grader replays covered calculus, linear algebra, neural networks and generative models. The fresh manual reading sampled distractors and explanations.
- **Transformers and inference.** All 41 topics received item-level checks using calculations, code execution, independently keyed answers or manual review. Changed lesson passages were checked against their definitions and examples. The checks included all 145 parameter combinations in two joint-probability questions and all 24 in the SFT mean question.
- **Reinforcement learning.** All 108 fixed numeric answers and 3,049 legal draws across 81 templates in the topic files were independently recomputed. The review also checked 48 expression questions, 11 text questions, 37 code-reading questions, 13 code completions, eight debugging questions and the five additional project reflections. For the 430 multiple-choice and 93 explanation questions, the review compared the current items with earlier independent readings and examined the changes.
- **Paper guides and labs.** The 21 assigned guides were checked against their cited papers. All seven executable project reference solutions passed their verifiers, totaling 61 checks. The eighth assignment was a stub in the reviewed snapshot.

## Errors that changed what a learner would learn or receive credit for

| Example | Correction and verification |
| --- | --- |
| SimCLR | Qualified the batch-size, projection-head and temperature comparisons by their actual experiment. ImageNet’s temperature comparison does not establish the best temperature for CIFAR-10. Verified against Figure 9, Table 5 and the appendix. [SimCLR paper](https://arxiv.org/pdf/2002.05709) |
| DPO | The weighting factor in Equation 7 scales a preference pair’s gradient contribution. The factor alone cannot determine the size of the optimizer update. [DPO paper](https://arxiv.org/pdf/2305.18290v3) |
| Automatic differentiation | Corrected what the forward pass records, when gradients are computed, and the conditions on the differentiation and complexity claims. [PyTorch paper](https://arxiv.org/pdf/1912.01703v1) · [Autodiff survey](https://arxiv.org/pdf/1502.05767v4) |
| Truncated SVD | Replaced a claim of rank exactly k with rank at most k. Keeping two terms for a diagonal matrix with entries 3, 0 and 0 gives rank one. [Corrected rubric](../content/exercises/eigen-svd.yaml) |
| Nearest neighbors | Expressing spending in cents can change which neighbor is closest. A broad spending range alone cannot guarantee a change for a given query. Tested examples with both outcomes. [Corrected exercise](../content/exercises/knn.yaml) |
| Learner answers | Corrected four contrastive-learning keys and their two-decimal feedback. Allowed floating-point equivalents in probability and mean questions, and conventional reward subscripts in a terminal DQN target. Replayed correct answers, equivalent answers and near misses. |
| Reinforcement learning feedback | Corrected seven parameter draws in three templates where a number triggered feedback for a different calculation. Corrected the PPO clipping explanation and verified the reference implementation on a finite log-ratio large enough to overflow a direct exponential. [PPO paper](https://arxiv.org/pdf/1707.06347v2) |

On the audit snapshot, the final workspace check passed with zero curriculum warnings. All 162 curriculum and lab tests passed. The template sweep found zero invalid values or grading conflicts under its checks. In 84 templates, a generated answer sometimes equaled a number displayed in the question. That observation concerns question difficulty and does not establish a factual error.

The result combines fresh checks with earlier independent review of identical material. Free-response coverage assesses the prompt, rubric and exemplar. A passing numerical check cannot certify an explanation or guarantee that every valid learner phrasing will receive appropriate feedback.

## Verification on the merge base

After integrating the corrections with main at `7edfa595`, the same five course outlines contained 121 distinct topics, 413 steps and 4,796 exercises. The additional ten exercises are outside the 4,786-record comparison above. All eight assigned project reference implementations passed all 65 verifier checks, including the four checks for the newly available [inference lab](../content/projects/inference-engine.yaml).

## Follow-up on the merged course

A fresh pass against `c447170d` covered the ten additional single-topic exercises and all 42 parts of the 14 multistep problems. All ten keys were defensible. Independent solutions to the 42 parts passed the production grader, and it rejected all 84 incorrect probes. Two prompts needed clearer assumptions. The message classifier now specifies a single logit for binary logistic regression, and the sensor question identifies the Gaussian mixture that supplies its responsibilities.

The inference lab fits its output head and keeps its randomly initialized positional embeddings fixed. Its CPU timer stops when next-token logits are available. Its quantizer rounds to the nearest integer with ties to even. The lab instructions and metric labels now describe those behaviors. Independent probes compared cached attention at 64 prefix lengths and checked the fused affine expression on 33 inputs.

A second reader found a missing differentiability condition in the tangent-plane summary and a misleading historical claim in the Domingos rubric. Section 12 of the 2012 article discusses learning deep representations and cites a 2009 survey. [Original article](https://homes.cs.washington.edu/~pedrod/papers/cacm12o.pdf)

The template consistency sweep again covered 2,864,988 legal draws across 493 templates. All eight reference implementations passed all 65 lab checks. This pass sampled the previously reviewed prose and question keys, with additional source checks and independent mathematical replays.
