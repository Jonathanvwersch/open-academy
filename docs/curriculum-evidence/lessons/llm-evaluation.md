# Language-model evaluation

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| LEV-1 | objective, where_this_fits, lev-clean-benchmarks.tldr/explain/worked, summary | GPT-3 §4 and App. C discuss overlap detection and limits of contaminated-vs-clean comparisons. The first rendered diagram, description and example agree: 4/4 seen and 3/6 fresh yield 70% overall and 50% fresh. Difficulty can differ across groups; the gap by itself does not identify a causal exposure effect. Separate development and final prompts prevent direct selection on the reported sample. [Brown et al.](https://arxiv.org/pdf/2005.14165) |
| LEV-2 | lev-pairwise-scores.tldr/explain/worked, summary | Zheng et al. §2 describes paired comparisons. Under the lesson's explicit half-credit convention, (2+0.5)/4=62.5%. This depends on opponent, sample, tie convention and rubric. Both candidates can be wrong when one is preferred. [Zheng et al.](https://arxiv.org/pdf/2306.05685) |
| LEV-3 | lev-judge-bias.tldr/explain/worked, summary | §3 Tables 2–3 document position sensitivity and verbosity bias. In the second rendered SVG and description a left vote selects A in order one and B after the swap. Two displays produce one prompt-level decision; the authored human adjudication rule settles the cat-on-mat example for A. A swap leaves length unchanged, so it cannot remove length preference. |
