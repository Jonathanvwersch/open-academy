# Answer-field review for linear-regression

The field paths below are relative to each exercise ID in `content/exercises/linear-regression.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](linear-regression-blind.md).

- `lr-add-contributions-basics` · `options[a,b,c,d], solution` — d defines the fitted predictor. a gives a classification task; b connects two samples (its feedback blurs linear interpolation with nearest-neighbor prediction); c claims exhaustive enumeration, which cannot be performed over all real coefficients. A finite grid search can compare candidates. Its feedback should distinguish these cases.
- `lr-interpret-weights-basics` · `options[a,b,c,d], solution` — d gives a conditional change in fitted output. a counts appearances, b describes intercept and c reverses the direction of dependence.
- `lr-batch-predictions-basics` · `options[a,b,c,d], solution` — b batches inputs to the same model. a is one input, c compares multiple models on one input and d confuses summing predictions with the intercept.
- `lr-check-predict` · `answer, tolerance, solution` — 360+30+50=440 thousand pounds; multiplying by 1000 gives £440,000. The exact key uses requested units.
- `lr-weight-meaning` · `options[a,b,c], solution` — a isolates a one-tonne increase at fixed distance. b compares coefficients of different units. c drops the distance term and the baseline 2. Using metres divides the distance coefficient by 1000.
- `lr-bias-trick` · `options[a,b,c], solution` — a appends b so the extra coordinate always contributes b. b would add 1, which fails for arbitrary b; c's length d cannot multiply d+1 columns.
- `lrp-why-bias` · `options[a,b,c,d], solution` — a shifts all predictions equally. b treats bias as feature-dependent, c conflates actual sales with model outputs, d says 10 is smaller than 3 and wrongly attributes bias to one feature. The latter's feedback addresses the attribution only.
- `lrp-price-template` · `params, answer_expr, tolerance, solution, common_wrong` — 3a+10k+50 gives 420 at (120,1); common_wrong[0] lacks the fixed 50. Seed displays “1 bedrooms”, so singular draws produce a grammatical error.
- `lrp-dot-template` · `params, answer_expr, tolerance, solution, common_wrong` — 3a+10k gives 370. common_wrong[0] adds a bias of 50; this is a valid numerical counterexample to including that particular intercept, although the question specifies none. Seed displays “1 bedrooms”.
- `lrp-order` · `solution, answer, tolerance, common_wrong` — (2,120)·(3,10)+50=1256, whereas the intended semantic alignment gives (120,2)·(3,10)+50=430 as in common_wrong[0].
- `lrp-bias-once` · `options[a,b,c], solution` — a=370. b adds 50 twice, c omits it. 300+20 are feature contributions and the single baseline brings the sum to 370.
- `lrp-new-task` · `solution, answer, tolerance, common_wrong` — The no-report points (2,5),(3,7) fix size slope 2 and bias 1. common_wrong[0] uses 5 (observed response) and [1] uses 2 (slope). The 4-report point is consistent with 0.5 per report.
- `lrp-why-hold-fixed` · `options[a,b,c], solution` — a compares fixed-area predictions 370 and 380. b denies the model handles simultaneous changes (110 m² and 3 bedrooms predicts 410); c asserts causality without evidence.
- `lrp-change-template` · `params, answer_expr, tolerance, solution, common_wrong` — Change 3d gives 42 when d=14. common_wrong[0] includes 50, which cancels between predictions.
- `lrp-both-template` · `params, answer_expr, tolerance, solution, common_wrong` — The signed change is 3d+10k, at (15,1) giving 55. common_wrong[0] retains only 10k. d≥5 makes the omitted contribution nonzero.
- `lrp-units` · `options[a,b,c], solution` — a multiplies the coefficient by 100 because the input decreases by that factor. b decreases the coefficient too and c does not compensate. The 100 m² contribution remains 300.
- `lrp-negative` · `options[a,b,c,d], solution` — a is −2×2=−4 thousand. b flips sign, c reports B's whole distance contribution −10, d uses just one kilometre. c.feedback's 4 thousand is an unsigned magnitude; signed B−A is −4.
- `lrp-zero-input` · `options[a,b,c], solution` — a evaluates 3×0+10×0+50=50. b infers a real-world bound and c turns a constant intercept into a varying area slope.
- `lrp-batch-template` · `params, answer_expr, tolerance, solution, common_wrong` — The first row gives 3a+70 and the second 3a+140; the sum is 6a+210, giving 870 at a=110. common_wrong[0] 6a+160 drops one bias.
- `lrp-augmented-template` · `params, answer_expr, tolerance, solution, common_wrong` — At (120,1), 415−360−10=45 is the coefficient on a constant-one column. common_wrong[0] reports feature value 1. Seed displays “1 bedrooms”.
- `lrp-bias-trick` · `options[a,b,c], solution` — a gives (3,10,50). b adds only 1 per house; c lacks the coefficient needed by the third column.
- `lrp-robot-change` · `answer, tolerance, solution, common_wrong` — Payload change −2 plus lookup change +3 gives +1. common_wrong[0] isolates lookup change, [1] adds 2+3 with wrong payload sign and [2] includes the otherwise cancelling intercept.
- `lrp-robot-batch` · `answer, tolerance, solution, common_wrong` — 9+3+12=24. common_wrong[0] adds three extra intercepts, [1] omits all three. All rows have a one in coordinate 3.
- `lr-explain-model` · `rubric[r1,r2,r3], exemplar, solution` — r1 matches feature ordering and affine formula; r2 states conditional coefficients with units; r3 uses Xw+b1 to add the bias to each house. The three lesson steps show those operations; exemplar and solution match the prompt.
- `lrp-add-self-explain` · `options[a,b,c,d], solution` — a pairs area and bedrooms with their own coefficients. b uses numerical sort; c swaps only the inputs giving 962 rather than 360 (12+900+50). d attributes the bias to the first feature.
- `lrp-weights-self-explain` · `options[a,b,c,d], solution` — a: identical 300-area and 50-bias terms cancel. b applies bias once only, c compares absolute coefficient sizes and d compares weights rather than feature changes. Correct change=10.
- `lrp-straight-line` · `options[a,b,c,d], solution` — a: each one-square-metre increment always adds 3. b changes the intercept, c changes bedroom terms, d varies bedroom count despite the fixed-count comparison. None changes the specified area slope.
- `lrp-batch-self-explain` · `options[a,b,c,d], solution` — a writes one affine prediction for each row. b splits one bias across rows, c treats it as a correction for batch size, d adds by feature column. The worked first row gives 370.
- `lrp-recall-contributions-say` · `rubric[first,second], exemplar` — first and second match the first lesson step's weighted sum with one intercept. The exemplar gives both operations in order.
- `lrp-recall-contributions-contrast` · `options[a,b,c,d], solution` — b is constant across examples. a is input data, c depends on the features, d contributes coefficient times feature. An explicitly appended constant feature is equivalent to an intercept, a construction taught later in the lesson.
- `lrp-recall-contributions-formula` · `answer, variables, solution` — w1*x1+w2*x2+b includes the intercept once. At x=(1,2),w=(3,4),b=5 it gives 16, while omission would give 11.
- `lrp-recall-weights-say` · `rubric[first,second], exemplar` — first is the change holding other features fixed; second evaluates the model at zero input. The lesson's conditional house comparisons and bias example teach both claims in the exemplar.
- `lrp-recall-weights-contrast` · `options[a,b,c], solution` — c is required to preserve the model when rescaling a feature. a confuses importance with unit choice; b moves an input-dependent quantity into a constant.
- `lrp-recall-weights-formula` · `answer, variables, solution` — Holding everything else fixed gives w(x+k)−wx=wk. The solution and key cover negative coefficients and zero.
- `lrp-recall-batch-say` · `rubric[first,second], exemplar` — first puts one example per row with features aligned to w; second maps each row to one prediction. The batch worked example and exemplar preserve the input ordering.
- `lrp-recall-batch-contrast` · `options[a,b,c], solution` — a already applies the bias through the column of ones. b doubles that offset and c fails to reduce feature contributions into predictions.
- `lrp-recall-batch-formula` · `accept, regex, solution` — The n-vector of ones gives the constant vector b1. The regex accepts the independently written “an n-entry column vector of ones”, standard compact notation and ellipsis forms; a vector of zeros fails.
- `linreg-review-bias-from-reading` · `answer, tolerance, solution` — Predicted value 17 with contribution 3×4=12 leaves a constant 5. Substitution returns 17.
- `linreg-review-two-input-change` · `options[a,b,c], solution` — c identifies subtracting a signed negative contribution. a wrongly requires the bias, b claims swapped coefficients although their positions match. Correct sum 8−15=−7.
- `linreg-review-batch-row` · `answer, tolerance, solution` — The second row is (4,3). The affine score is 12−6+4=10; exact grading is appropriate.
- `linreg-review-offset-weight` · `answer, tolerance, solution` — Zero net change implies −2×6+3w=0. w=4 cancels the −12 first contribution.

## Independent recheck after repairs

- `lr-add-contributions-basics.options[b,c].feedback` now explain that a least-squares line need not pass through a sample and that the coefficient space is infinite. For responses (0,1,0) at inputs (−1,0,1), the fitted constant line at 1/3 misses all three points. The normal equations find this minimizer without enumerating all slopes and intercepts.
- Re-rendered seed 1 through the blind packet generator. `lrp-price-template`, `lrp-dot-template` and `lrp-augmented-template` now each say “a bedroom count of 1”, and the arithmetic still gives 420, 370 and 45.
