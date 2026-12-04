# Answer-field review for naive-bayes

The field paths below are relative to each exercise ID in `content/exercises/naive-bayes.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](naive-bayes-blind.md).

- `nb-joint-basics` · `options[a,b,c], solution` — Conditional independence holds within a fixed class. Unequal marginal word probabilities are allowed and posterior class frequencies need not be equal.
- `nb-joint-why` · `options[a,b,c], solution` — Both probabilities describe the spam subpopulation. Evaluating a candidate class does not establish that it is the true class or justify reusing its rates elsewhere.
- `nb-joint-product` · `params, answer_expr, tolerance, common_wrong, solution` — With a/10 and b/10 the model assigns ab/100. The sum is a different expression and may exceed one. Seed 0.3×0.5=0.15.
- `nb-joint-absent` · `answer, tolerance, solution` — An absent trial contributes 0.8 instead of 0.2. Multiplying by offer presence 0.5 gives 0.4.
- `nb-joint-duplicate` · `options[a,b,c], solution` — Copied indicators cause the likelihood to multiply the same signal twice; they do not change priors or the class from which rates are estimated.
- `nb-joint-builds` · `answer, tolerance, solution` — Timeout and retry probabilities multiply by the complement 1−0.7 for the cache clue: 0.4×0.5×0.3=0.06.
- `nb-score-basics` · `options[a,b,c], solution` — Prior times class-conditioned likelihood gives joint class/evidence mass. Addition or an unconditional feature likelihood does not implement that product.
- `nb-score-why` · `options[a,b,c], solution` — Summing both class/evidence joints gives the marginal probability of the evidence, distinct from the prior or a class-specific likelihood.
- `nb-score-posterior` · `params, answer_expr, tolerance, common_wrong, solution` — Scores are a/50 and 4b/50. Normalization yields a/(a+4b), rounded to three places. Wrong answer retains only the joint spam score. Seed gives 7/11≈0.636.
- `nb-score-rare` · `options[a,b,c], solution` — A larger class prior can outweigh lower within-class word probability. Both classes share the divisor; comparing two factors within spam never compares the scores across classes.
- `nb-score-normalize` · `answer, tolerance, solution` — The three scores sum to 0.2, giving p(work|x)=0.12/0.20=0.6.
- `nb-score-tickets` · `answer, tolerance, solution` — Both class scores equal 0.09, so normalizing by their sum 0.18 gives 0.5 despite the smaller billing prior.
- `nb-count-basics` · `options[a,b,c], solution` — Before smoothing count within spam and divide by all spam. Dividing by all emails computes the joint frequency; dividing by emails with trial reverses the conditioning.
- `nb-count-why` · `options[a,b,c], solution` — Binary values are present and absent. Add one count for each, not one per class or one for each distinct word type.
- `nb-count-smooth` · `params, answer_expr, tolerance, common_wrong, solution` — Smoothed rate (k+1)/(8+2); k/8 omits smoothing. For allowed k=1..3 the two rates differ; seed k=2 gives 0.3.
- `nb-count-prior` · `answer, tolerance, solution` — Before observing words, prior spam frequency is 10/25=0.4. The word counts are extraneous.
- `nb-count-absence` · `answer, tolerance, solution` — One of the six spam messages lacks bonus. Add one pseudo-observation to both categories to get 2/8=0.25.
- `nb-count-builds` · `answer, tolerance, solution` — Observed failed-build prior 0.5; smoothed no-retry likelihood 1/8. The score is 1/16 and need not equal the posterior.
- `nb-code-basics` · `options[a,b,c], solution` — Starting with prior preserves exactly one factor. Using the first feature prematurely would duplicate a feature or miss the prior; the total score is for posterior normalization.
- `nb-code-why` · `options[a,b,c], solution` — The control branch depends on that particular word's observed indicator, neither a rate threshold nor the iteration count. Zero selects the absent probability.
- `nb-code-absent` · `accept, solution` — For observed zero use 1−p. The four accepts differ only in whitespace, parentheses and integer vs float literal; all compute the complement.
- `nb-code-output` · `answer, tolerance, solution` — Following Python's branches gives 0.5×(1−0.2)×0.5. Executed displayed code with Python, output 0.2.
- `nb-code-reset` · `fix_options, solution` — buggy_line=4 resets prior on every iteration. Fix a retains the running product; b adds probabilities and c replaces the feature factor with another prior. On prior .5 and chances .8,.5 the correct value is .2 vs the bug's .25.
- `nb-code-tags` · `accept, solution` — Observed values [1,0] multiply the first rate and complement the second. Independent calculation access .16>outage .12; running displayed Python printed access. Exact-match variants accept the bare or quoted label.
- `nb-joint-explain` · `rubric[fixed-class,product], exemplar, solution` — Both rubric items and exemplar require independence from the other feature values conditional on a class and multiplication of the observed values' conditional probabilities. That is stronger than pairwise independence in three or more features.
- `nb-joint-recall` · `options[a,b,c], solution` — A feature may have different rates between classes whether or not other features are conditionally independent. Class-specific differences neither violate nor establish conditional independence.
- `nb-joint-formula` · `answer, variables, solution` — For two independent within-class conditions a,b, P(A∩B|class)=ab; e.g. 0.3×0.5=0.15.
- `nb-score-explain` · `rubric[class-score,posterior], exemplar, solution` — Prior times conditional likelihood yields unnormalized score. Posterior divides by positive sum of all scores. Added that prerequisite to prompt, example and solution so zero-evidence inputs are excluded.
- `nb-score-recall` · `options[a,b,c], solution` — Class probability conditional on observed words is the posterior. Before seeing them one uses the prior; chance of those words given class reverses the conditioning.
- `nb-score-formula` · `answer, variables, solution` — For positive s and i, s/(s+i) lies in (0,1) and equals 0.5 when scores tie.
- `nb-count-explain` · `rubric[add-counts,zero-score], exemplar, solution` — Both rubric elements identify incrementing both counts within class and preventing a zero product from an unseen feature value. General positive priors are a separate issue.
- `nb-count-recall` · `options[a,b,c], solution` — After n presences and no absences, (n+1)/(n+2) is strictly below one and, for n>0, greater than a half. Smoothing does not erase data.
- `nb-count-formula` · `answer, variables, solution` — With k presences among n, smoothed presence count is k+1 and total n+2, giving (k+1)/(n+2).
- `nb-code-explain` · `rubric[initial-score,zero-factor], exemplar, solution` — Rubric and exemplar require starting at prior and multiplying 1−p for each observed zero, rather than ignoring this feature.
- `nb-code-recall` · `options[a,b,c], solution` — The conditional absence chance belongs to the current class; using presence or a pooled class probability changes the scoring rule.
- `nb-code-formula` · `answer, variables, solution` — s(1−p) multiplies the score so far by the observed zero's class-specific probability, e.g. .5×.7=.35.
- `nb-review-within` · `options[a,b,c], solution` — For two word events, within-spam independence is precisely factorization of their within-spam joint. Equal marginals or independence before conditioning do not guarantee it.
- `nb-review-rank` · `options[a,b,c], solution` — A common positive normalization constant preserves strict ordering and ties. Its effect does not depend on whether the largest score exceeded one half.
- `nb-review-score` · `answer, tolerance, solution` — Urgent prior .4 times within-urgent .5 for down and .8 for absence of retry gives .16 unnormalized mass.
- `nb-review-zero` · `answer, tolerance, solution` — No observed absence in 18 inbox emails gives smoothed (0+1)/(18+2)=.05. Spam counts do not enter this class-conditioned probability.
- `nb-review-loop` · `accept, solution` — The running score multiplies by chance in either order. The four accepts implement this with optional outside parentheses, preserving earlier factors.
- `nb-review-code-prob` · `answer, tolerance, solution` — The displayed Python takes else since value=0 and evaluates .5×(1−.3). Its observed output was 0.35.
- `nb-explain` · `rubric[assumption,prediction,smoothing], exemplar, solution` — All three rubric criteria and the exemplar distinguish class-conditioned independence, maximum of prior×likelihood scores, and binary add-one smoothing. Unseen values then have positive probability in that class.

Independent correction check of nb-score-explain. For priors (0.25,0.75) and conditional feature likelihoods (0.6,0.2), the scores are (0.15,0.15) and the posteriors are (0.5,0.5). If both likelihoods are zero, normalization requires 0/0. The revised prompt, exemplar and solution restrict division to positive total score.
