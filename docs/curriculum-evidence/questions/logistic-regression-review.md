# Answer-field review for logistic-regression

The field paths below are relative to each exercise ID in `content/exercises/logistic-regression.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](logistic-regression-blind.md).

- `lr-classification-basics` · `options[a,b,c], solution` — Binary describes the two possible target categories. The number of features or using a numerical interval of possible prices does not make the task binary.
- `lr-classification-reason` · `options[a,b,c], solution` — A score of 2 exceeds probability bounds. Positive scores need not be prices and fractional probabilities are allowed.
- `lr-classification-faded` · `answer, tolerance, solution` — z=2×3−2=4. Bias enters the weighted sum once.
- `lr-classification-template` · `params, answer_expr, tolerance, solution` — Across sampled x,w,b, the score is wx+b. Seed 1 gives 1×3−1=2 and the grid includes zero input where z=b.
- `lr-classification-confusion` · `options[a,b,c,d], solution` — Scores 0 and −3 become 0.5 and about 0.047. Neither zero nor negativity of the raw score implies a zero or negative probability.
- `lr-classification-transfer` · `answer, tolerance, solution` — z=6+b=−1 gives b=−7.
- `lr-sigmoid-basics` · `options[a,b,c], solution` — Finite real scores map to probabilities strictly between zero and one. The label is not the sigmoid input, and thresholding is what produces a class.
- `lr-sigmoid-reason` · `options[a,b,c], solution` — 0.88≥0.5 yields decision 1. This decision neither rounds away the probability nor guarantees the observed label.
- `lr-sigmoid-faded` · `answer, tolerance, solution` — exp(0)=1, so sigmoid(0)=1/2.
- `lr-sigmoid-template` · `params, answer_expr, tolerance, solution` — For z=ln k, exp(−z)=1/k, so p=k/(k+1) throughout k=2…5. Tolerance 0.000050000001 accommodates an exact fraction or four-decimal rounding.
- `lr-sigmoid-confusion` · `options[a,b,c], solution` — The fixed threshold chooses label 1; it does not sample class labels each time. Model-assigned probability for label 0 remains 1/4.
- `lr-sigmoid-transfer` · `answer, tolerance, solution` — z=−ln3 gives p=1/(1+3)=1/4, which falls below the 1/2 cutoff. Enter class 0.
- `lr-bce-basics` · `options[a,b,c], solution` — Single-example BCE=−ln(probability of observed class). This grows as that probability approaches zero; fractional probabilities themselves are legitimate.
- `lr-bce-reason` · `options[a,b,c], solution` — Observed sale selects 0.119. Neither taking the larger probability nor scoring the predicted class implements this loss for a confidently wrong estimate.
- `lr-bce-faded` · `answer, tolerance, solution` — −ln(1/2)=0.693147…, or 0.6931 at the requested precision.
- `lr-bce-template` · `params, answer_expr, tolerance, solution` — For binary y and p=k/4, use −ln p at y=1 and −ln(1−p) at y=0. Six grid cases yield only 0.2877,0.6931,1.3863.
- `lr-bce-confusion` · `options[a,b,c], solution` — With y=1, ln(4/3)<ln2. Milder uncertainty is not rewarded for its own sake, and correct classes need not score zero loss.
- `lr-bce-transfer` · `answer, tolerance, solution` — The actual legitimate class received probability 1/4, giving ln4=1.386294… or 1.3863.
- `lr-bce-squared-error` · `options[a,b,c], solution` — 0.99²=0.9801 versus −ln0.01≈4.605. As sale probability approaches zero, BCE diverges while squared error approaches one. y still determines the scored class.
- `lr-gradient-basics` · `options[a,b,c], solution` — Chain rule gives dL/dz=p−y. A discrete thresholded label cannot be this derivative in general, and converting to each weight derivative multiplies by x.
- `lr-gradient-reason` · `options[a,b,c], solution` — ∂z/∂w=2 and ∂z/∂b=1 for this input. Corrected c feedback explicitly distinguishes ∂z/∂b from ∂L/∂b=p−y; the factor two has no connection to category count.
- `lr-gradient-faded` · `answer, tolerance, solution` — ∂L/∂w=(−1/2)×4=−2.
- `lr-gradient-template` · `params, answer_expr, tolerance, solution` — Across k=1…3, binary y and allowed nonzero x the score slope is k/4−y. Multiply by x; seed result 0.5.
- `lr-gradient-confusion` · `options[a,b,c], solution` — At x=0, weight derivative vanishes and bias derivative remains nonzero by stipulation. Equal nonzero slopes and two zero slopes both contradict this.
- `lr-gradient-transfer` · `answer, tolerance, solution` — Original p=0.5 gives dw=1,db=−0.5. A simultaneous step at η=0.5 produces (−0.5,0.25) and z=1.25 at x=−2.
- `lr-explain-logistic-regression` · `rubric[prediction,probability,loss], exemplar` — Three required criteria and exemplar describe wx+b, sigmoid as estimated sale chance, and the negative log probability of the observed outcome, including the no-sale branch.
- `lr-recall-score-say` · `rubric[first,second], exemplar` — Both criteria cover binary categories encoded by 0 and 1, and linear weighted input plus bias. The exemplar uses the one-input case.
- `lr-recall-score-contrast` · `options[a,b,c], solution` — Only weighted score is unbounded; the allowed labels are 0,1 and model probabilities lie in [0,1].
- `lr-recall-score-formula` · `answer, variables, solution` — The expression wx+b agrees, e.g., x=−2,w=3,b=1 gives −5 by direct substitution.
- `lr-recall-sigmoid-say` · `rubric[first,second], exemplar` — Sigmoid maps each finite real score into (0,1); the probability assigned to label 1 is conditional on model inputs. Both rubric criteria and exemplar express this.
- `lr-recall-sigmoid-contrast` · `options[a,b,c], solution` — Probability at or above threshold implies decision 1 without certainty. Finite sigmoid output need not and cannot equal one.
- `lr-recall-sigmoid-formula` · `accept, regex, solution` — The denominator term is exp(−z)=1/exp(z). With revised regex production grading accepted every authored alias, dollar-wrapped reciprocal, whitespace in exp( z ), and exp(−z) using ASCII minus. It rejected exp(z) and both lone dollar delimiters.
- `lr-recall-bce-say` · `rubric[first,second], exemplar` — Both rubric criteria and exemplar cover selecting the observed label's predicted probability and the behavior of its negative log near zero.
- `lr-recall-bce-contrast` · `options[a,b,c], solution` — Observed 0 selects 1−p. Factor 1−y=1 determines which log term appears, and p is assigned to label 1.
- `lr-recall-bce-formula` · `answer, variables, solution` — For y=0 the expression gives −ln(1−p) and for y=1 gives −ln p. Variable choices enforce binary y and strictly interior p.
- `lr-recall-gradient-say` · `rubric[first,second], exemplar` — The criteria and exemplar give (p−y)x for the weight and p−y for the bias, as the chain rule requires.
- `lr-recall-gradient-contrast` · `options[a,b,c], solution` — Positive learning rate, binary label and strictly interior p guarantee a bias change; zero input leaves weight fixed. Revised stem and solution make that premise and conclusion explicit.
- `lr-recall-gradient-formula` · `answer, variables, solution` — Subtract η times the weight derivative, w−η(p−y)x. At x=0 the answer reduces to w, and signs reverse for negative x.
- `logreg-review-loss-gap` · `answer, tolerance, solution` — Loss A−B=ln(0.8/0.2)=ln4≈1.39; rounding at end preserves the comparison.
- `logreg-review-score-code` · `options[a,b,c], solution` — The necessary code is w*x+b. Adding b to x makes its contribution wb; using bx+w exchanges the parameters.
- `logreg-review-threshold-code` · `accept, solution` — A nondecreasing decision with inclusive p≥0.5 is z≥0. Production grader accepted both z >= 0 and 0 <= z and every listed alias. It rejected z > 0 and z <= 0.
- `logreg-review-sigmoid-code` · `options[a,b,c], solution` — The erroneous function is sigmoid(−z), falling as z rises. It agrees with the intended value at zero but moves oppositely thereafter.
- `logreg-review-observed-label-code` · `accept, solution` — The broken implementation coincides with BCE for label 1 and returns −ln0.8 instead of −ln0.2 for label 0. Production grader credited 0 and (0), rejected 1.
- `logreg-review-bias-update-code` · `options[a,b,c], solution` — The correct line subtracts lr×(p−y). The alternatives reverse sign and incorrectly multiply by w. Neither is the general bias derivative.

Independent correction check. For lr-gradient-reason, differentiating z=wx+b gives dz/db=1 and dL/db=(dL/dz)(dz/db)=p−y. For lr-recall-gradient-contrast, with x=0, p=0.3 and learning rate 0.1, the weight change is zero for both binary labels and the bias change is −0.03 or +0.07. Interior p and positive rate exclude a zero bias update. For lr-recall-sigmoid-formula the production grader accepted exp(-z), its paired dollar-delimited form, and 1/exp(z). It rejected exp(z), an unpaired dollar delimiter and 1/(1+exp(-z)), which gives the whole sigmoid instead of the missing denominator term.
