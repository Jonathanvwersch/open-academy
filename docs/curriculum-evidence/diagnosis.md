# Why an earlier pass could miss these errors

The evidence identifies defects in the content and limits of specific checks. It does not identify a particular writer's thought process. The original passages are recoverable using the inventory revision and IDs.

| Example | Demonstrated gap | Change and distinguishing check |
| --- | --- | --- |
| DQN paper, summary.r3 | The paper's six-of-seven headline alone leaves the metric and comparator ambiguous. Table 1 contains both averages and best episodes. | Attach claims to particular rows, protocols and comparator. A Sarsa-average comparison yields 7; HNeat Best yields 6; human average yields 3. |
| GPT-3 paper, summary.exemplar | Checking that each sentence was true did not establish that the answer satisfied its own rubric. An intermediate repair corrected the prompt while the exemplar still described only few-shot. | Apply each required rubric row to the supplied answer. The revised text identifies demonstration counts 0, 1 and several. |
| derp-exp-log-mix, common_wrong feedback | The keyed derivative was correct, so testing only the correct expression would never expose the sentence claiming uniqueness of the exponential. | Inspect feedback independently, test the universal with 2 exp(x) and remove the false uniqueness claim. |
| mctdp-inc-code-complete | The grader normalizes whitespace, then compares against an enumerated answer list. The key succeeds even when another algebraically valid submission fails. | Independently submit a regrouped arithmetic solution, check its behavior, state the requested form, and accept the confirmed equivalent. |
| linreg-numpy, t-grad and t-split | The published names of successful verifier checks described more than the checks exercised. The bias check used an analytic expression, and a same-seed rerun could not detect a splitter ignoring its seed. | Perturb the bias when calculating the numerical derivative. Test changed seed and validation fraction, alongside unchanged-seed reproducibility. |
| cm-mask-scores.worked | The displayed targets and adjacent prose each described a possible training sequence, but they used different sequence lengths. | Derive input/target pairs from the exact displayed text and compare with every row and the prose. In the four-token example sat predicts on. |

A green progression simulation tests learner delivery and scheduling. It cannot decide whether a prose claim is supported. Historical evidence for which of these steps an earlier reviewer actually performed is incomplete.
