# Answer-field review for svm

The field paths below are relative to each exercise ID in `content/exercises/svm.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](svm-blind.md).

- `svm-score-basics` · `options[a,b,c], solution` — Sign is sign(yz); a negative score is correct for y=−1, and zero score gives zero margin.
- `svm-score-self` · `options[a,b,c], solution` — Normal derivative along the unit normal equals ||w||=2. Number of features and reply count do not convert score to distance.
- `svm-score-distance-template` · `params, answer_expr, tolerance, common_wrong, solution` — ||w||=5 across the nine parameter pairs and yz ranges from 8 to 22. Dividing by 7 or omitting division differs from dividing by 5.
- `svm-score-rescale` · `options[a,b,c], solution` — Tripling w,b triples numerator and denominator of yz/||w|| and leaves it unchanged.
- `svm-score-wrong-side` · `answer, tolerance, solution` — Score 2 times label −1 divided by 4 gives −.5.
- `svm-score-transfer` · `options[a,b,c], solution` — A distance 6/4 beats B's 4/2 for shortest move to the line; raw margins and correctness alone fail.
- `svm-hard-basics` · `options[a,b,c], solution` — Minimum perpendicular distance bounds feasibility for all training points; mean and maximum ignore the closest ones.
- `svm-hard-self` · `options[a,b,c], solution` — Continuity forces the opposite-label segment to cross the line; at least one endpoint is within half-segment length of the crossing, and perpendicular distance is no greater.
- `svm-hard-gap-template` · `params, answer_expr, tolerance, common_wrong, solution` — For all nine parameter pairs, 0<a<b<24, giving margin (b−a)/2. Whole gap b−a and half outer gap 12 miss the support pair.
- `svm-hard-feasibility` · `options[a,b,c], solution` — Canonical constraint yz≥1 fails at .5 despite correct sign; wrong-side reasoning misclassifies it.
- `svm-hard-width` · `answer, tolerance, solution` — Canonical edge separation from zero to +1 is 1/.25=4.
- `svm-hard-transfer` · `options[a,b,c], solution` — Identical feature vectors have a common score, so neither moving the line through them nor scaling it satisfies opposite positive unit margins.
- `svm-soft-basics` · `options[a,b,c], solution` — Between the decision plane and edge, 0<yz<1 gives a positive loss. yz≥1 gives zero.
- `svm-soft-self` · `options[a,b,c], solution` — In this worked case the shared score is +1. Labels ±1 yield margins ±1 and losses 0 and 2.
- `svm-soft-hinge-template` · `params, answer_expr, tolerance, common_wrong, solution` — All nine combinations give positive score 2a−b and negative label, hence hinge 1+2a−b (distinct from zero and raw score).
- `svm-soft-c-tradeoff` · `options[a,b,c], solution` — Only hinge sum is multiplied by C. Excess positive margin costs nothing and squared weight term has fixed coefficient.
- `svm-soft-inside` · `answer, tolerance, solution` — Functional margin .25, hinge .75.
- `svm-soft-transfer` · `options[a,b,c], solution` — The objective slope in C is the candidate's total loss; A has the smaller slope. Equal mistake counts don't imply equal hinge sums.
- `svm-score-review` · `options[a,b,c], solution` — Common positive denominator gives double distance for margin 6 vs 3.
- `svm-hard-review` · `answer, tolerance, solution` — Both edges differ by two score units, so full gap 2/.5=4 feature units.
- `svm-hard-review-support` · `options[a,b,c], solution` — A new constraint already satisfied cannot improve the old optimum; existing boundary stays feasible only for the listed beyond-edge point.
- `svm-soft-review` · `answer, tolerance, solution` — Margins 2,.5,−1.5 yield losses 0,.5,2.5 for total 3.
- `svm-explain-boundary` · `rubric[first,second,third], exemplar` — Three substantive requirements align with separating/maximizing, closest points limiting margin, and hinged soft constraints. Removed unasked-for vocabulary from the nearest-point criterion; exemplar retains terminology.
- `svm-score-recall-say` · `rubric[first,second], exemplar` — Exemplar gives magnitude as perpendicular distance and sign relative to true class.
- `svm-score-recall-contrast` · `options[a,b,c], solution` — Positive scaling preserves zero set and normalized distances; the raw functional margin scales.
- `svm-score-recall-formula` · `answer, variables, solution` — m/r for all m including zero and positive r; sign follows m.
- `svm-hard-recall-say` · `rubric[first,second], exemplar` — Both separation and maximizing the minimum perpendicular training distance are explicit.
- `svm-hard-recall-contrast` · `options[a,b,c], solution` — Hinge penalty relaxes hard constraints, preserving deterministic scores from features and avoiding any probability requirement.
- `svm-hard-recall-formula` · `accept, regex, solution` — Canonical m_i≥1 attains one. Text key/regex accept 1, +1, 1.00, one and positive one, while minus one does not qualify.
- `svm-soft-recall-say` · `rubric[first,second], exemplar` — Revised weight-penalty criterion to accept the conceptual squared-norm explanation the prompt asks for. Exemplar still supplies the canonical half and C times total hinge loss.
- `svm-soft-recall-contrast` · `options[a,b,c], solution` — Loss is zero on the closed ray m≥1. It is positive at .5, and vanishes at 2 as well as 1.
- `svm-soft-recall-formula` · `answer, variables, solution` — max(0,1−m) spans both linear and zero regions; the explicit domain probes negative m, 0, boundary 1 and larger values.

Independent recheck of svm-explain-boundary and svm-soft-recall-say. Points at −2 and +2 with opposite class labels delimit the widest separating interval even if a learner omits the name “support vectors.” For the soft-margin objective, stating that the regularizer penalizes squared weight length correctly characterizes what it charges for. The exemplar’s factor of 1/2 fixes a convention but is unnecessary to answer the conceptual prompt.
