# Answer-field review for ensembles

The field paths below are relative to each exercise ID in `content/exercises/ensembles.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](ensembles-blind.md).

- `ens-bagging-basics` · `options[a,b,c,d], solution` — Sampling training rows with replacement makes repeats, omissions and overlap possible. Previous predictions do not set the draws.
- `ens-bagging-why-mean` · `options[a,b,c,d], solution` — Mean weights are 1/T by definition; equal training error or distinct-row counts are unnecessary and measured times are not outputs to average.
- `ens-bagging-build-time` · `params, answer_expr, tolerance, solution` — The three generated numerators sum to 3a+3b+21, so dividing by 3 gives a+b+7 on all six parameter pairs.
- `ens-bagging-sample` · `options[a,b,c,d], solution` — Only A,B,B,D repeats a row. The other choices are permutations available without replacement.
- `ens-bagging-distinct-inputs` · `answer, tolerance, solution` — (6+10+14+18)/4=12 despite overlapping training data.
- `ens-bagging-vote` · `options[a,b,c,d], solution` — Five billing votes beat four bug and three access; plurality can be below half.
- `ens-oob-basics` · `options[a,b,c,d], solution` — Eligibility requires zero appearances, so prediction accuracy and the distinction between one and two copies are irrelevant.
- `ens-oob-why-exclude` · `options[a,b,c,d], solution` — A in the first tree's training rows disqualifies it. Correctness of prediction and other omitted/repeated IDs do not change that.
- `ens-oob-average` · `answer, tolerance, solution` — C occurs only in tree 1's sample, so average 10 and 16.
- `ens-oob-probability` · `answer, tolerance, solution` — Two independent misses with p=1/2 each give 1/4.
- `ens-oob-no-tree` · `options[a,b,c,d], solution` — Additional draws can exclude E. Reweighting old in-bag trees, using single-copy trees or removing features cannot repair eligibility.
- `ens-oob-importance` · `answer, tolerance, solution` — Changed files contributes 12 in tree 1 and zero in tree 2; divide by two, not by its number of contributing trees.
- `ens-oob-score` · `answer, solution, tolerance` — Eligible vote sets by row are {3},{1},{1,2}, predictions 7,5,6 and errors 4,4,9. Tolerance around 5.67 includes 17/3 and excludes 5.66.
- `ens-forest-basics` · `options[a,b,c,d], solution` — Per-node feature restriction is new. Per-tree bootstrap already occurs and targets are unchanged.
- `ens-forest-why-redraw` · `options[a,b,c,d], solution` — Feature reuse remains possible across nodes, but its eligibility depends on the newly sampled set. Other trees do not supply features.
- `ens-forest-missing` · `answer, tolerance, solution` — By symmetry a given feature is included with probability 2/8, hence excluded with 6/8.
- `ens-forest-correlated` · `options[a,b,c,d], solution` — For B trees of variance v, variance of the average is v[1+(B−1)ρ]/B. A higher mean correlation therefore leaves more variance.
- `ens-forest-two-splits` · `answer, tolerance, solution` — Independent omissions both have probability .5; product .25.
- `ens-forest-tune` · `options[a,b,c,d], solution` — 9% is below 14% and 11%; candidate diversity alone does not select the best setting.
- `ens-boosting-basics` · `options[a,b,c,d], solution` — Fit y−F, not original y, newest tree alone, or preceding step size.
- `ens-boosting-why-refresh` · `options[a,b,c,d], solution` — First correction 6 is scaled to 3, leaving 5 of the target 8. The observed target remains unchanged.
- `ens-boosting-residual` · `answer, tolerance, solution` — 11−14=−3, correcting overprediction.
- `ens-boosting-two-rounds` · `answer, tolerance, solution` — 0+.25×12+.25×(−4)=2.
- `ens-boosting-splits` · `options[a,b,c,d], solution` — Two binary splits can form three leaves. Round count and learning rate alone do not add leaves inside one tree.
- `ens-boosting-stop` · `options[a,b,c,d], solution` — 20-tree validation MSE 8 is lowest. Training MSE continues falling and the train-validation gap is not the selection criterion.
- `ens-explain` · `rubric[part-1,part-2,part-3], exemplar` — All three requirements appear in exemplar: bootstrap-and-average, per-split feature restriction, and fitting residuals.
- `ens-bagging-recall-say` · `rubric[part-1,part-2], exemplar` — Separate bootstrap samples and arithmetic mean both appear in exemplar.
- `ens-bagging-recall-contrast` · `options[a,b,c,d], solution` — All features eligible and independently resampled training rows characterize bagging; OOB is evaluation, and boosting changes targets sequentially.
- `ens-bagging-recall-formula` · `answer, variables, solution` — Independent mean (a+b)/2 holds for negative and positive predictions and preserves common predictions.
- `ens-oob-recall-say` · `rubric[part-1,part-2], exemplar` — Both omission and averaging are in the exemplar; added the case where no eligible tree exists so averaging an empty set is never implied.
- `ens-oob-recall-contrast` · `options[a,b,c,d], solution` — Filtering eligible trees per row distinguishes OOB from fixed validation, full ensemble in-sample and sequential boost scoring.
- `ens-oob-recall-formula` · `answer, variables, solution` — One-draw miss probability 1−1/n. Independent n draws multiply to its nth power, including n=1 when omission probability vanishes.
- `ens-forest-recall-say` · `rubric[part-1,part-2], exemplar` — Exemplar states both fresh feature subsets and the possible variance benefit from reduced cross-tree covariance.
- `ens-forest-recall-contrast` · `options[a,b,c,d], solution` — Redrawing candidates can exclude a formerly eligible feature; row draws occur per tree, boosting residuals per tree, and a fixed feature set cannot explain changing eligibility.
- `ens-forest-recall-formula` · `answer, variables, solution` — Each feature has identical m/p marginal inclusion probability; complement 1−m/p is well-defined for all enumerated input pairs including m=p.
- `ens-boosting-recall-say` · `rubric[part-1,part-2], exemplar` — Both parts specify signed residual y−F and additive learning-rate-scaled correction.
- `ens-boosting-recall-contrast` · `options[a,b,c,d], solution` — Only boosting conditions subsequent fitting targets on prior outputs. Bootstrap samples/feature draws/OOB checks preserve targets.
- `ens-boosting-recall-formula` · `answer, variables, solution` — F becomes F+s×t, so t=0 leaves F intact and s=1 adds the full signed correction.
- `ens-review-variance` · `options[a,b,c,d], solution` — Variability over repeated draws measures variance. Bias/error require target information; this setup has no boosting learning rate.
- `ens-review-oob-label` · `options[a,b,c,d], solution` — 8% is incorrect eligible votes aggregated to one classification per eligible ticket. Row omission frequency, full votes and individual losing votes measure other quantities.
- `ens-review-importance` · `options[a,b,c,d], solution` — Total error reduction averaged over the same tree count favors larger total, regardless of split count. OOB counts and output magnitudes are unrelated.
- `ens-review-bagging-average` · `answer, tolerance, solution` — 32/4=8 gigabytes.
- `ens-review-boosting-rate` · `answer, tolerance, solution` — The scale giving 20+8s=22 is s=.25.
- `ens-review-forest-diversity` · `options[a,b,c,d], solution` — Drawing a strict subset can omit elapsed time; the other procedures still include or privilege elapsed time.
- `ens-review-negative-correction` · `answer, tolerance, solution` — 16+.5×(−4)=14 and true−prediction=10−14=−4.

Independent exemplar check of ens-oob-recall-say. If every bootstrap sample contains a given training row, that row has zero eligible trees; an out-of-bag mean for the row would divide by zero. The revised exemplar explains that it has no out-of-bag prediction.
