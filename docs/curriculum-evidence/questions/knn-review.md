# Answer-field review for knn

The field paths below are relative to each exercise ID in `content/exercises/knn.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](knn-blind.md).

- `knn-classify-basics` · `options[a,b,c,d], solution` — Each selected label contributes one vote. Multiplying weights, feature centroids and global plurality omit local label voting.
- `knnp-classify-self-explain` · `options[a,b,c,d], solution` — Square root is strictly increasing, including for floating-point distances in this example; a distance above 1 grows when squared.
- `knnp-classify-dist-template` · `hints, solution, answer_expr, params, common_wrong, tolerance` — A scaled 3–4–5 triangle gives 5s for any s>0; 7s is the L1 distance and 25s² the squared distance. Constraints leave the same offsets.
- `knnp-classify-vote` · `hints, solution, answer, common_wrong, tolerance` — Squared distances 1,5,17,17,98 put both tied points inside the four. Three spam, one ham gives .75 rather than global .6 or ham .25.
- `knnp-classify-k-flip` · `options[a,b,c,d], solution` — Compare first label alert and prefix alert,normal,normal. All three alternative combinations miss at least one vote.
- `knnp-classify-code-read` · `accept, solution` — Squared distances 1,2,1,41 select one low, two high; stdout high matches exact_match and accept.
- `knnp-classify-new-setting` · `options[a,b,c,d], solution` — Binary vote counts sum to an odd number, regardless of equal distances. Oddness guarantees neither reduced search work nor correct training labels.
- `knn-regression-basics` · `options[a,b,c,d], solution` — Average y, not x; no coefficient fitting or majority vote. Weighted sum with uniform 1/k matches the solution.
- `knnp-regress-self-explain` · `options[a,b,c,d], solution` — The code sorts before aggregation and the arithmetic mean acts on targets, not distances. Dictionaries can hold numbers.
- `knnp-regress-mean-template` · `hints, solution, answer_expr, params, common_wrong, tolerance` — Distances 4,1,1,9 are fixed; (3b+6d)/3=b+2d. The omitted fourth target b+30d gives b+9d when averaged over all four; unnormalized sum is 3b+6d.
- `knnp-regress-parametric` · `options[a,b,c,d], solution` — The number of linear coefficients for fixed features stays fixed while training cases grow. Per-query neighbour selection does not fit slopes.
- `knnp-regress-extrapolate` · `hints, solution, answer, common_wrong, tolerance` — At x=100 two nearest responses are 50 and 40. 110 extrapolates an imposed line and 50 takes just one neighbour.
- `knnp-regress-code-complete` · `accept, solution` — Each accepted generator/list and unpacking/indexing variant computes the same mean because 1≤k≤n implies len(nearest)=k.
- `knnp-regress-new-setting` · `options[a,b,c,d], solution` — Local prediction can follow nonlinear waves. A two-feature linear model exists, while averaging remains within observed target extremes and brute-force cost grows with n.
- `knn-choose-k-basics` · `options[a,b,c,d], solution` — Revised the timing of choosing k to specify validation precedes final testing. Neighbour count is neither dimension, radius nor a fitted weight; smoothed predictions are a tendency.
- `knnp-choose-k-self-explain` · `options[a,b,c,d], solution` — Validation 12% at 5 beats 26% at 1 and 21% at 11. Distinct rows self-match at 1; matching the training score is irrelevant.
- `knnp-choose-k-error-rate-template` · `hints, solution, answer_expr, params, common_wrong, tolerance` — m/n is in [.02,.36] with n=100,200,300 and m a multiple of six, so decimals terminate. Accuracy and percentage diagnoses differ from the key.
- `knnp-choose-k-table` · `options[a,b,c,d], solution` — 11% at k=7 is smallest. The untouched test supplies the final estimate after selecting on validation.
- `knnp-choose-k-all-n` · `hints, solution, answer, common_wrong, tolerance` — Sum 100/5=20. Median 18 or raw sum 100 give the two identified wrong answers.
- `knnp-choose-k-spot-mistake` · `options[a,b,c,d], solution` — Self distance is uniquely zero for distinct vectors. Other choices conflate nearest-label copying with guessing, linear decision boundaries or a sample-size rule.
- `knnp-choose-k-new-setting` · `options[a,b,c,d], solution` — Changing k changes how many neighbours vote without changing the metric, cleaning labels, or reversing local/global voting.
- `knn-scaling-limits-basics` · `options[a,b,c,d], solution` — Euclidean metric can be evaluated in different numerical units, but dominant coordinate differences can distort neighbour ranks. Scaling affects neither row count nor a guaranteed best k.
- `knnp-scaling-self-explain` · `options[a,b,c,d], solution` — Training-only bounds preserve held-out evaluation. Out-of-range predictions are possible, and including a query cannot turn a positive range into zero.
- `knnp-scaling-minmax-template` · `hints, solution, answer_expr, params, common_wrong, tolerance` — Numerator step_k×span and denominator 10×span cancel to step_k/10. Positive lo and step_k<10 rule out accidental agreement with raw-ratio feedback.
- `knnp-scaling-leakage` · `options[a,b,c,d], solution` — Feature extrema from validation/test leak even in unsupervised preprocessing. Dataset size and the chosen k are unaffected.
- `knnp-scaling-cost-dim` · `options[a,b,c,d], solution` — Adding 50 equally weighted noise dimensions can dominate three useful ones. Min-max rescaling neither removes noise nor reduces brute-force scanning cost.
- `knnp-scaling-debug` · `fix_options, solution` — buggy_line 3 supplies validation rows to both extrema. fix_options[a–d] checked: training-only repairs both, validation-only leaks, one-sided transform changes coordinate systems, sorting preserves extrema.
- `knnp-scaling-new-setting` · `hints, solution, answer, common_wrong, tolerance` — Differences .3,.4 give .5. Wrong .7 sums them, .25 omits the square root.
- `knn-explain` · `rubric[predict-rule,choose-k,scaling-leakage], exemplar` — Removed unasked-for limits-extra grading criterion. Exemplar now states how training-only bounds prevent leakage and selection minimizes validation error, completing all three requested criteria.
- `knnp-recall-classify-say` · `rubric[find-neighbours,majority-share], exemplar` — Exemplar matches closest training inputs under the specified metric and plurality among k.
- `knnp-recall-classify-contrast` · `options[a,b,c], solution` — Only classifier k-NN votes. The other two alternatives average responses and fit linear parameters respectively.
- `knnp-recall-classify-contrast2` · `options[a,b,c], solution` — The square preserves ties. Signed sums can cancel, and the dot product alone omits candidate norms.
- `knnp-recall-regression-say` · `rubric[mean-targets,non-parametric], exemplar` — Exemplar covers both local mean and storage-based prediction with no fixed-length fitted model.
- `knnp-recall-regression-contrast` · `options[a,b,c], solution` — Any unweighted mean is in its inputs' range. Category voting and slope fitting do not define this regressor.
- `knnp-recall-regression-formula` · `answer, variables, common_wrong, solution` — Independent sum divided by 3 equals the expression throughout the domain. Omitting /3 generally changes it.
- `knnp-recall-choose-k-say` · `rubric[smoothness,validation-choice], exemplar` — Widened smoothness criterion and exemplar to cover both numeric predictions and class boundaries. Validation minimum selects k even if no boundary is jagged.
- `knnp-recall-choose-k-contrast` · `options[a,b,c], solution` — k=n=200 always includes every training target. A subset of one or three can omit all nonzero targets.
- `knnp-recall-choose-k-contrast2` · `options[a,b,c], solution` — Validation selects k. Training can self-match and earlier test comparisons would influence the final evaluation.
- `knnp-recall-scaling-say` · `rubric[why-scale,train-only], exemplar` — Both criteria and exemplar cover feature-range effects and estimating extrema from the training set.
- `knnp-recall-scaling-contrast` · `options[a,b,c], solution` — Brute force takes n distances of d entries each; neither weight convergence nor inevitable failure to self-match applies.
- `knnp-recall-scaling-formula` · `answer, variables, common_wrong, solution` — b>a throughout the supplied domains, so (x−a)/(b−a) is defined. Omitting a from either numerator or denominator does not match as a function.
- `knn-review-classify-2d-math` · `hints, solution, answer, common_wrong, tolerance` — Distances 0,3,4,10. First three targets sum to 135; k=1 gives 30 and averaging all four gives 255/4=63.75.
- `knn-review-minmax-out-of-range` · `hints, solution, answer, common_wrong, tolerance` — (60−10)/(50−10)=1.25; 1 can be obtained by including 60 as a new cap, 1.2 divides by the unshifted maximum.
- `knn-review-scaled-dist` · `hints, solution, answer, common_wrong, tolerance` — Latency difference .6 and retry difference .4 give .52 squared distance. Summing differences gives 1.
- `knn-review-impl-code-read` · `answer, tolerance, solution` — Output 15.0 follows squared distances 0,9,16,145 and first two targets 10,20.
- `knn-review-impl-code-complete` · `accept, solution` — All accepted generator/list and zip/index alternatives sum squared coordinate differences. Both subtraction orders square to the same value.
- `knn-review-impl-debug` · `fix_options, solution` — buggy_line 4 reverses nearest ordering. Of fix_options[a–d], removing reverse works for every k, slicing the tail gives n−k, changing the final vote or adding coordinates leaves ranking wrong.
- `knn-review-conceptual-lazy` · `options[a,b,c,d], solution` — Brute-force k-NN defers distance computation. No per-query optimization, repeated validation or separate fitted linear models are part of it.
- `knn-review-conceptual-units` · `options[a,b,c,d], solution` — Scaling a coordinate by 100 scales its squared distances by 10,000 and can reorder neighbours at many k. Self distance remains zero.

Independent correction check. knn-choose-k-basics and knnp-recall-choose-k-say apply to class votes and numeric target averages. With all training classes identical even k=1 has a constant class prediction, so a jagged boundary is a possibility. For knn-explain, an extreme held-out feature used in min–max bounds changes the distance scaling of that coordinate compared with other coordinates, and may change the nearest neighbor. Fitting on the training features and applying the same transformation to held-out examples excludes that leakage. The exemplar covers both prediction rules, model selection and this reason for the preprocessing split.
