# Language-model evaluation

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| LEV-1 | objective, where_this_fits, lev-clean-benchmarks.tldr/explain/worked, summary | GPT-3 §4 and App. C discuss overlap detection and limits of contaminated-vs-clean comparisons. The first rendered diagram, description and example agree: 4/4 seen and 3/6 fresh yield 70% overall and 50% fresh. Difficulty can differ across groups; the gap by itself does not identify a causal exposure effect. Separate development and final prompts prevent direct selection on the reported sample. [Brown et al.](https://arxiv.org/pdf/2005.14165) |
| LEV-2 | lev-pairwise-scores.tldr/explain/worked, summary | Zheng et al. §2 describes paired comparisons. Under the lesson's explicit half-credit convention, (2+0.5)/4=62.5%. This depends on opponent, sample, tie convention and rubric. Both candidates can be wrong when one is preferred. [Zheng et al.](https://arxiv.org/pdf/2306.05685) |
| LEV-3 | lev-judge-bias.tldr/explain/worked, summary | §3 Tables 2–3 document position sensitivity and verbosity bias. In the second rendered SVG and description a left vote selects A in order one and B after the swap. Two displays produce one prompt-level decision; the authored human adjudication rule settles the cat-on-mat example for A. A swap leaves length unchanged, so it cannot remove length preference. |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L195 | lev-clean-benchmarks | Exposure to a benchmark question can support recall on that item without improving skill on unseen items. Inflation depends on whether the answer changes. |
| Bullet 2, L196 | lev-pairwise-scores | Half credit on a tie gives an expected half win under a fair tiebreak; denominator counts the rated pairs specified by the procedure. |
| Bullet 3, L197 | lev-judge-bias | Swapping A/B presentation while retaining the model identities distinguishes model preference from first-position preference. |
| Bullet 4, L198 | lev-judge-bias | Even a position-invariant judge can favor length or style. Human checks and coverage descriptions address other sources of bias. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/llm-evaluation.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. One judge favoring the left position picks different models when order is reversed. Swapping eliminates neither verbosity bias nor benchmark contamination.

- Opening L14 (“LLM evaluation means checking how well a large…”) → lev-judge-bias, L145 (“An LLM judge is a language model asked to compare answers…”).
- Opening L16 (“We need fresh requests to check whether…”) → lev-clean-benchmarks, L28 (“Fine-tuning can change an assistant's answers, so we need a…”).
- Recap L6, sft. With response-only loss, prompt tokens enter the conditioning context but only labeled response predictions contribute directly to the objective. [Prerequisite lesson](../../../content/lessons/sft.yaml).
- Recap L8, evaluation-metrics. Among 100 rows with one positive, an all-negative classifier has 99% accuracy and zero recall. The metric choice changes what the reported score means. [Prerequisite lesson](../../../content/lessons/evaluation-metrics.yaml).
- Recap L10, train-test-split. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split. [Prerequisite lesson](../../../content/lessons/train-test-split.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| lev-clean-benchmarks | L22 → L43, L23 → L43, L24 → L55 | L33, Ten benchmark questions split into four seen in training, shown in… (visible labels include 10 benchmark questions, 4 of 4 correct, Width shows the question…) |
| lev-pairwise-scores | L82 → L88, L83 → L88, L84 → L116 | No embedded SVG |
| lev-judge-bias | L139 → L145, L140 → L169, L141 → L183 | L150, Two presentations of the same answer pair. First presentation: Left… (visible labels include First display, Swapped display, Judge picks Left → B) |
