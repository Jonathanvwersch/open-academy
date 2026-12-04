# perplexity grader review

[Recorded blind answers](perplexity-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `ppl-score-basics` — Submitted a, b, c. Only a earned credit. Field review: Perplexity is the inverse geometric mean of assigned true-token probabilities. Accuracy ignores probability magnitudes and joint probability lacks length normalization.
- `ppl-score-self` — Submitted a, b, c. Only b earned credit. Field review: Two scored tokens mean taking a square root of reciprocal joint probability to express a per-token score.
- `ppl-score-loss` — Blind 5.29. Checked 9 legal parameter combinations with adjacent submissions ±0.01 and 18 authored wrong-answer feedback submissions. Unrounded calculation received credit on 1/9 cases. Field review: Exp of mean log loss is sqrt(4*7)=5.2915.
- `ppl-score-prefix` — Blind 4. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Use files after two (1/8) and saved after two files (1/2). Reciprocal square root of 1/16 is 4.
- `ppl-score-product` — Blind 5. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Cube root of 125 gives 5.
- `ppl-score-zero` — Submitted a, b, c. Only c earned credit. Field review: A true token assigned zero drives its log loss to infinity, regardless of the other probabilities.
- `ppl-score-bits` — Blind 2. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Bit losses are 1,4,1 with arithmetic mean 2.
- `ppl-eval-basics` — Submitted a, b, c. Only a earned credit. Field review: Use a held-out test only after selecting models on development data.
- `ppl-eval-self` — Submitted a, b, c. Only c earned credit. Field review: A fresh set keeps reported generalization performance separate from model selection.
- `ppl-eval-tokenizer` — Submitted a, b, c. Only a earned credit. Field review: Different token units give different per-token denominators even on identical text.
- `ppl-eval-leak` — Submitted a, b, c. Only c earned credit. Field review: Selection tickets influenced the chosen model, requiring another held-out set for an independent estimate.
- `ppl-eval-compare` — Blind 2.83. Checked 21 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/21 cases. Field review: A has perplexity 4. B's probability product is 1/8 so sqrt(8)=2.828 is lower.
- `ppl-eval-task` — Submitted a, b, c. Only b earned credit. Field review: Question-answering quality needs a direct answer-quality comparison on matched questions.
- `ppl-review-repeated` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Each token contributes -ln(1/3), hence exp(mean loss)=3.
- `ppl-review-nats` — Blind 6. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: sqrt(3*12)=6.
- `ppl-review-length` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The reciprocal square root of 1/25 is 5 and reciprocal fourth root of 1/81 is 3.
- `ppl-review-overlap` — Submitted a, b, c. Only a earned credit. Field review: Training and development duplicates compromise the claimed estimate on unseen documents.
- `ppl-review-targets` — Submitted a, b, c. Only b earned credit. Field review: Teacher-forced scoring conditions on the actual build passed history even if the model prefers failed.
- `ppl-recall-score-say` — Required product, root. Optional none. Submitted all required rows, each single omission, and no rows. Field review: This excludes given starting tokens and normalizes the joint score for continuation length.
- `ppl-recall-score-contrast` — Submitted a, b, c. Only c earned credit. Field review: The same positive total loss divided by more tokens gives a smaller mean loss and therefore a smaller perplexity.
- `ppl-recall-score-formula` — Accepted exp(l) and (exp(l))+0. Rejected 2^l. Field review: Exponentiate the mean measured in natural-log units.
- `ppl-recall-eval-say` — Required dev, test. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Selection and final measurement require independent data.
- `ppl-recall-eval-contrast` — Submitted a, b, c. Only b earned credit. Field review: Use development data for choices during iteration.
- `ppl-recall-eval-units` — Submitted a, b, c. Only a earned credit. Field review: Identical tokenization and text still require matching scored positions and available context.
- `ppl-final` — Required observed, lower, setup. Optional none. Submitted all required rows, each single omission, and no rows. Field review: A probability assigned to a preferred alternative cannot substitute for the observed target. Model selection and test scoring should keep the final logs held out.

Independent correction check of ppl-score-loss. At inverse probabilities 4 and 7, exponentiating the mean log gives √28=5.29 rounded. The unexponentiated average is about 1.67. The grader accepted 5.29 and delivered the intended feedback for 1.67.
