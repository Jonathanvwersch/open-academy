# Answer-field review for sgd-minibatch

The field paths below are relative to each exercise ID in `content/exercises/sgd-minibatch.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](sgd-minibatch-blind.md).

- `sgm-average-basics` · `options[a,b,c,d], solution` — Gradient of mean loss equals mean gradient at one parameter state. Average objective value, worst example and stale gradient are different.
- `sgm-average-why` · `options[a,b,c,d], solution` — (4+0)/2=2 because two examples enter the objective, independent of parameter count, sign or learning rate.
- `sgm-average-template` · `params, answer_expr, tolerance, solution` — The average is (a+b)/2 throughout the signed even-integer grid, including cancellations.
- `sgm-sum-trap` · `options[a,b,c,d], solution` — Slopes 2 and 6 yield 4; descent yields 4.6. Summing, adding instead of subtracting and first-example-only give 4.2,5.4,4.8.
- `sgm-update-template` · `params, answer_expr, tolerance, solution` — Mean squared-loss gradient simplifies to 2w−a−b. Subtract .1 times it, including zero gradients and duplicated targets.
- `sgm-two-parameters` · `options[a,b,c,d], solution` — Mean components (2,2) move parameters to (1.8,2.8); alternative outputs follow sum, wrong sign, first row only.
- `sgm-epoch-basics` · `options[a,b,c,d], solution` — An epoch traverses the data once under the stated schedule. A single batch need not be a full epoch and training does not restart.
- `sgm-epoch-why` · `options[a,b,c,d], solution` — Second batch differentiates 2(w−y) at updated 2.8. Targets and learning rate are unchanged.
- `sgm-epoch-template` · `params, answer_expr, tolerance, solution` — N generated as batches×size, so exact divisibility always holds and epochs×batches is the total.
- `sgm-short-batch` · `options[a,b,c,d], solution` — Full sizes 4,4 then remainder 2. Third update averages its actual two gradients to 4.
- `sgm-fresh-slope` · `answer, tolerance, solution` — At new starting weight 2, two gradients −4 and −8 average to −6, giving 2.6.
- `sgm-shuffle-application` · `options[a,b,c,d], solution` — Shuffling randomizes order and membership while preserving input-target pairs. Clarified that an actual shuffle may repeat a previous sorted sequence.
- `sgm-noise-basics` · `options[a,b,c,d], solution` — Subtract full gradient from batch gradient at identical parameters. Neither residuals, arithmetic errors nor target changes are gradient sampling noise.
- `sgm-noise-why` · `options[a,b,c,d], solution` — Batch 1,3 moves the global optimum 4 to 3.6. For quadratic full loss, increase .4²=.16 to 5.16.
- `sgm-noise-template` · `params, answer_expr, tolerance, solution` — Nonzero generated g gives w−.1g; a zero full gradient does not force batch g to zero.
- `sgm-large-batch-trap` · `options[a,b,c,d], solution` — Uniform averaging tends to reduce sampling variability while increasing examples per update. Correct arithmetic and a larger batch do not guarantee every full-loss reduction.
- `sgm-exact-pair` · `options[a,b,c,d], solution` — Slopes +6 and −6 cancel. Other pairs, e.g. targets 1 and 3, yield +4.
- `sgm-timing-application` · `options[a,b,c,d], solution` — Compare common loss reduction over the same elapsed time from comparable initial states. Neither raw update speed nor lower variance alone decides.
- `sgm-explain-training` · `rubric[average,epoch,tradeoff], exemplar, solution` — Removed unasked-for larger-batches grading criterion. Remaining criteria match one update, dataset coverage and possible full-loss increase from sampling; exemplar supplies each.
- `sgm-recall-batch-say` · `rubric[average,move], exemplar` — Both current-parameter average and signed learning-rate-scaled move are required and described.
- `sgm-recall-batch-contrast` · `options[a,b,c], solution` — Until one batch is complete, all example derivatives use its starting state; epoch starting value can differ from the current one.
- `sgm-recall-batch-formula` · `answer, variables, solution` — w−η(g1+g2)/2, including zero net gradient and arbitrary signed gradients in domain.
- `sgm-recall-epoch-say` · `rubric[epoch,updates], exemplar` — Criteria and exemplar state once through the examples and updating after each batch before moving on.
- `sgm-recall-epoch-contrast` · `options[a,b,c,d], solution` — Keep weights across epochs. Clarified option b feedback: shuffling randomizes groups and order, without guaranteeing a new permutation.
- `sgm-recall-epoch-formula` · `answer, variables, solution` — All enumerated m divide both N=60 and N=120, yielding integer N/m.
- `sgm-recall-noise-say` · `rubric[difference,all], exemplar` — Both defining difference at fixed parameters and removal of sampling noise with an entire-dataset batch are present.
- `sgm-recall-noise-contrast` · `options[a,b,c], solution` — Full gradient −2 with η>0 raises w. The unrelated +3 mini-gradient would lower it.
- `sgm-recall-noise-contrast2` · `options[a,b,c], solution` — Equal elapsed time and same training objective allow comparable progress; last batch can be easier and update count ignores usefulness.
- `sgd-minibatch-review-opposing` · `options[a,b,c], solution` — Opposite signed slopes average to 0, so plain SGD leaves the parameter fixed. No last-example preference or averaging magnitudes.

Independent recheck. A shuffle of three examples can return their original order (probability 1/6 under a uniform shuffle), so it randomizes ordering without guaranteeing a different grouping. Updated the remaining “avoiding the same groups” wording in the epoch contrast stem. Keeping the learned parameters and shuffling realizes both requested behaviors. The explanation rubric credits the requested gradient calculation and update without requiring an unrelated memory claim.

Independent recheck of revised `sgm-recall-epoch-contrast.prompt`: keeping learned weights and sampling a random permutation uniquely meets both requested conditions (c). With n distinct indices the old order has probability 1/n! under a uniform shuffle, which is compatible with the new wording.
