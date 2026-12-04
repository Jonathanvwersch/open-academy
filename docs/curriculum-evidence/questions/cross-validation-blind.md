# Independent answers for cross-validation

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `cv-rotate-basics` — b. Fit all other folds and score the excluded one.
- `cv-rotate-worked` — b. Previous fit saw B and therefore cannot validate on B.
- `cv-rotate-code` — i != held_out, yielding a,b,e,f.
- `cv-rotate-fit-count` — 3. One validation and three training rounds.
- `cv-rotate-reused-model` — a. Fold 2 must be excluded completely and fold 3 restored.
- `cv-rotate-duplicate` — a. When A is held out the duplicate in C is fitted and conversely.
- `cv-average-basics` — c. Average held-out fold errors.
- `cv-average-worked` — a. Squaring prevents signed residuals cancelling.
- `cv-average-template` — 15=(6+12+27)/3.
- `cv-average-predictions` — 7. Fold A MSE=(1+9)/2=5; (5+9)/2=7.
- `cv-average-loo` — 10=11−1.
- `cv-average-budget` — b. Five fits train on 16 each and exhaust the budget; two folds only train on 10.
- `cv-select-basics` — b. Minimize common cross-validation error to select before using final test.
- `cv-select-worked` — a. 8 uses reserved unseen builds for the model refitted after selection.
- `cv-select-table` — b. A averages 6 vs B's 4 minutes.
- `cv-select-refit` — c. Refit the selected model on all 60 development logs and test on the untouched 12.
- `cv-select-overfit` — b. The training advantage fails to transfer to held-out cases.
- `cv-select-test-reuse` — a. Test reuse has turned those examples into selection data.
- `cv-explain-workflow` — Reserve a separate test set. Split the rest into k groups and use identical groups and scoring for both models. Refit on the other k−1 groups and evaluate on the remaining group once each, average those k held-out errors and choose the lower. Fit the winner anew on the whole development sample, then evaluate once on the reserved test examples.
- `cv-recall-rotate-say` — Partition the development data into k non-overlapping groups. Rotate the held-out one, fitting a fresh model to all remaining groups and evaluating the held-out group.
- `cv-recall-rotate-contrast` — c. The held-out group rotates.
- `cv-recall-rotate-formula` — k-1.
- `cv-recall-average-say` — Use each fold's error when it is held out and average those k scores.
- `cv-recall-average-contrast` — a. Each example forms one fold, so their counts match.
- `cv-recall-average-formula` — (a+b)/2.
- `cv-recall-select-say` — Compare mean held-out fold errors for all candidates on the same folds. Refit the lowest-error candidate on all development examples, and evaluate that fit on a separate untouched test set.
- `cv-recall-select-contrast` — c. All development examples contribute to the final refit.
- `cv-recall-select-contrast2` — a. A common metric permits a like-for-like comparison.
- `cv-review-changed-folds` — b. Pairwise fold assignments remove a source of variability between candidates.
- `cv-review-missing-folds` — c. There is no error using a model trained without the fifth fold and evaluated on it.
- `cv-review-validation-code` — folds[held_out].
- `cv-review-reserve-test` — a. 54−9=45=5×9 development messages, disjoint from nine final-test messages.
