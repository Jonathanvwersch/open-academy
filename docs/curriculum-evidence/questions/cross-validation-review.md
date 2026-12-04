# Answer-field review for cross-validation

The field paths below are relative to each exercise ID in `content/exercises/cross-validation.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](cross-validation-blind.md).

- `cv-rotate-basics` · `solution, options[a,b,c]` — Held-out scoring excludes that fold from fitting. Reversal and fitting on all groups each violate that condition.
- `cv-rotate-worked` · `solution, options[a,b,c]` — A→B swaps the excluded group from A to B. C is used throughout and A reenters training.
- `cv-rotate-code` · `solution, accept` — Both operand orders and parenthesized comparisons select indices 0 and 2. Equality selects 1 and reverses the split.
- `cv-rotate-fit-count` · `solution, answer, tolerance` — 4−1=3 is exact.
- `cv-rotate-reused-model` · `solution, options[a,b,c]` — Only indices 1,3,4 exclude 2. Neither reusing the fit nor fitting again on 1,2,4 removes access to fold 2.
- `cv-rotate-duplicate` · `solution, options[a,b,c]` — A and C each see the other copy in training; holding out B scores neither duplicate.
- `cv-average-basics` · `solution, options[a,b,c]` — Average all held-out folds. A minimum discards folds and a training statistic evaluates different examples.
- `cv-average-worked` · `solution, options[a,b,c]` — Residual squaring makes errors nonnegative while preserving magnitude ordering. Comparison is prediction vs its own target.
- `cv-average-template` · `solution, params, answer_expr, tolerance` — The expression divides the sum of the three held-out MSEs by three for every admissible parameter triple. The constraint excludes a coincident middle score.
- `cv-average-predictions` · `solution, answer, tolerance` — Fold A contributes (1+9)/2=5, giving (5+9)/2=7.
- `cv-average-loo` · `solution, answer, tolerance` — Leave one of 11 out, hence 10 in fitting.
- `cv-average-budget` · `solution, options[a,b,c]` — Five fits with 16 examples beat two with 10; 20 leave-one-out fits exceed budget.
- `cv-select-basics` · `solution, options[a,b,c]` — Use held-out comparison for selection; selecting by test spoils its independence and training error rewards memorization.
- `cv-select-worked` · `solution, options[a,b,c]` — 6 measures validation across six development builds; 8 measures held-out test error of the final refit.
- `cv-select-table` · `solution, options[a,b,c]` — Average A=6, B=4. A wins fold one. Corrected the solution to distinguish the average from individual fold wins.
- `cv-select-refit` · `solution, options[a,b,c]` — All 60 development logs can enter the refit. Keeping one copy wastes fold data and using 72 leaks test examples.
- `cv-select-overfit` · `solution, options[a,b,c]` — A relative training-error reduction does not exclude absolute underfitting. Replaced the ambiguous underfitting option with a direct contradiction of the stated ordering. Held-out deterioration remains consistent with overfitting.
- `cv-select-test-reuse` · `solution, options[a,b,c]` — Fresh independent cases are needed after selecting on the first test. Neither training scores nor repeated scoring restore independence.
- `cv-explain-workflow` · `solution, exemplar, rubric[rounds,choice,final]` — Both answer texts cover every required act in rounds, choice and final: rotate exclusions, use matched folds/metric and select by mean, refit and test separately.
- `cv-recall-rotate-say` · `solution, exemplar, rubric[groups,round]` — Both answer texts describe disjoint approximately equal groups and rotating a fresh fit, satisfying both criteria.
- `cv-recall-rotate-contrast` · `solution, options[a,b,c]` — Validation-group membership rotates; test examples and metric remain fixed.
- `cv-recall-rotate-formula` · `solution, answer, variables` — For k=2 there is one training fold and in general k−1 across the variable domain.
- `cv-recall-average-say` · `solution, exemplar, rubric[errors,average]` — The errors and average rubric requires held-out evaluation in each round and averaging; each appears in both answer texts.
- `cv-recall-average-contrast` · `solution, options[a,b,c]` — One singleton fold per development example. Model count and external test size do not change this.
- `cv-recall-average-formula` · `solution, answer, variables` — Adding a and b and dividing by two is symmetric and returns a when a=b.
- `cv-recall-select-say` · `solution, exemplar, rubric[choose,test]` — Choose and test criteria require matching folds and metric, minimum average, refit and separate testing; example and solution supply all.
- `cv-recall-select-contrast` · `solution, options[a,b,c]` — Each validation fold joins the single final development-data fit. During a CV round one fold is excluded, and test scoring leaves weights fixed.
- `cv-recall-select-contrast2` · `solution, options[a,b,c]` — Common metric makes errors comparable, without forcing equal results or allowing reuse of a fit.
- `cv-review-changed-folds` · `solution, options[a,b,c]` — Repaired option c: one can indeed compute CV scores without a test set. Matched folds control split assignments; they provide neither common fitted weights nor independent final test scores.
- `cv-review-missing-folds` · `solution, options[a,b,c]` — Only the missing validation error adds the fifth fold's held-out examples to the mean. Training or final test error measures a different quantity.
- `cv-review-validation-code` · `solution, accept` — Four accepted expressions return the current group or a shallow copy. Narrowed prompt to direct indexing with the current loop variable to match the literal grader.
- `cv-review-reserve-test` · `solution, options[a,b,c]` — 5×9=45 with nine separate; both other layouts put test messages into development data.

Independent correction checks. cv-select-table has fold errors A=(1,8,9), B=(7,2,3). B loses fold 1 yet wins on average, 4 vs 6. Held-out scores alone cannot establish which model fits its training records more closely (cv-select-overfit). Reusing the same folds for two candidates pairs the comparison and supplies no independent final test (cv-review-changed-folds). Directly indexing folds with the current loop variable selects exactly the current validation fold as required (cv-review-validation-code).
