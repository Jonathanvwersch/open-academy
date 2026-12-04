# Answer-field review for evaluation-metrics

The field paths below are relative to each exercise ID in `content/exercises/evaluation-metrics.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](evaluation-metrics-blind.md).

- `lab-classifier-precision` · `answer, tolerance, solution` — Predicted-1 column contains four true and six false positives. Precision 4/10=0.4.
- `lab-classifier-recall` · `answer, tolerance, solution` — Class-2 row contains nine correct and three missed. Recall 9/12=0.75.
- `evm-recall-three-classes` · `answer, tolerance, common_wrong, solution` — Malware recall 6/8 less phishing recall 5/10 gives 0.25. Reversing gives −0.25. Using columns gives precision difference 6/8−5/7=1/28≈0.0357.
- `evm-count-basics` · `options[a,b,c], solution` — Matrix cells tally actual-predicted category pairs. Training order and numerical error magnitudes cannot be inferred from these counts.
- `evm-count-why` · `options[a,b,c], solution` — Both diagonal cells count toward accuracy, TP=6 and TN=88. Flags can be wrong and actual negatives can be classified correctly.
- `evm-false-alarm` · `options[a,b,c], solution` — Flagging a legitimate case predicts positive when actual is negative. Raising a flag alone does not make it a TP; a FN requires actual fraud.
- `evm-accuracy-template` · `params, answer_expr, tolerance, solution` — The four generated counts sum to 100 for k=5,10,15,20,25. Correct count is k+70, hence seed 0.90.
- `evm-always-fine` · `options[a,b,c], solution` — An always-legitimate detector gets 90 TN and 10 FN. Its accuracy is 90/100 while its fraud recall is zero.
- `evm-robot-count` · `options[a,b,c], solution` — Fraud row 15 caught, five missed; legitimate row five flagged, 75 cleared. Swapping either pair contradicts the stated totals.
- `evm-rare-class` · `options[a,b,c], solution` — An all-negative prediction reaches 99% while detecting none. The class imbalance is already supplied and training labels cannot reveal this test behavior.
- `evm-catch-basics` · `options[a,b,c], solution` — Recall conditions on true fraud. Conditioning on flags gives precision; including all transactions gives accuracy.
- `evm-catch-why` · `options[a,b,c], solution` — Precision includes 6 TP+2 FP as denominator; recall includes 6 TP+4 FN. Their numerators are both TP; neither ignores all errors or includes every observation.
- `evm-precision-template` · `params, answer_expr, tolerance, solution, common_wrong` — Predicted positive count is 20, so precision 5k/20. Wrong denominator 5k+10 uses FN and therefore produces recall. Excluding k=2 prevents keyed/wrong collision.
- `evm-recall-template` · `params, answer_expr, tolerance, solution` — True fraud count is 20 so recall is 5k/20 for k=1,2,3,4. Legitimate cases are outside this denominator.
- `evm-swapped-denominator` · `options[a,b,c], solution` — 8/(8+2)=0.8 is precision. Recall 8/(8+12)=0.4 neither includes TN nor counts FP as detected fraud.
- `evm-no-flags` · `options[a,b,c], solution` — Zero predictions implies precision denominator zero. All ten frauds missed yield recall 0/10, so a single metric undefined does not make the other one.
- `evm-spam` · `options[a,b,c], solution` — Trust in a blocked message corresponds to precision. Accuracy can be inflated by true negatives, recall alone can tolerate many false positives. Revised feedback/solution distinguish recall from the missed fraction 1−recall.
- `evm-numbers-basics` · `options[a,b,c], solution` — MAE averages magnitudes. Mean signed error can cancel while classification accuracy counts correct labels without a numeric error unit.
- `evm-numbers-why` · `options[a,b,c], solution` — A 40-unit error contributes 1,600 vs 100 for a 10-unit one. Squaring removes sign and favors larger magnitudes in the sum; division and final square root are still necessary for RMSE.
- `evm-mae-template` · `params, answer_expr, tolerance, solution` — Errors ±k and ±3k have absolute sum 8k. MAE=2k, giving 14 thousand pounds at k=7.
- `evm-rmse-template` · `params, answer_expr, tolerance, solution` — Single nonzero 4k gives total square 16k², MSE 4k², RMSE 2k for positive k. Seed gives 14.
- `evm-cancellation` · `options[a,b,c], solution` — Signed mean zero implies equality of average predictions and actuals, yet both MAE and RMSE equal 20. Revised a states the false individual prediction inference explicitly.
- `evm-units` · `options[a,b,c], solution` — Squaring prices introduces £²; root restores £. Neither fraction/dimensionless scoring nor reversed units describes these quantities.
- `evm-robot-distance` · `options[a,b,c], solution` — Both total absolute errors are eight. MSE A=4 vs B=16 gives RMSE 2 vs 4 minutes; B's three exact hits do not lower its MAE below A.
- `evm-explain` · `rubric[scores,recall,cost], exemplar, solution` — All three rubric elements/exemplar give 6/8 precision, 6/10 recall and 88 TN driving 94% accuracy despite four actual frauds missed.
- `evm-recall-count-say` · `rubric[first,second], exemplar` — The first criterion is accuracy across all examples. The second now credits a learner explaining class imbalance hiding missed fraud without requiring the extreme of missing every fraud. The exemplar illustrates that extreme.
- `evm-recall-count-contrast` · `options[a,b,c], solution` — Fraudulent decision on legitimate case is a false positive. A missed fraud is a false negative; correctly flagging actual fraud is a true positive.
- `evm-recall-count-formula` · `answer, variables, solution` — Accuracy divides TP+TN by the four-cell sum. Nonempty set ensures nonzero denominator; 6+88 over 100 gives 0.94 in the earlier example.
- `evm-recall-catch-say` · `rubric[first,second], exemplar` — Required criteria/exemplar distinguish posterior share among alerts (precision) from detection share among actual frauds (recall).
- `evm-recall-catch-contrast` · `options[a,b,c], solution` — With no predicted frauds precision is 0/0 and undefined. In this batch some fraud occurred so recall is defined and zero.
- `evm-recall-catch-formula` · `answer, variables, solution` — Precision TP/(TP+FP) needs at least one predicted positive, a premise stated in the prompt. FN belongs to the recall denominator instead.
- `evm-recall-numbers-say` · `rubric[first,second], exemplar` — The criteria/exemplar define MAE using magnitudes and explain how the square root of MSE converts squared price units back to price units.
- `evm-recall-numbers-contrast` · `options[a,b,c], solution` — MSE assigns a k-fold increase in magnitude a k² increase in squared contribution. Signed errors can cancel, and the models already tie in MAE.
- `evm-recall-numbers-formula` · `answer, variables, solution` — RMSE is sqrt((e1²+e2²+e3²+e4²)/4). For four errors (+2,−2,+2,−2) it gives 2; for (0,0,0,8) it gives 4.

Independent recheck of the three corrections. For evm-spam, take 10 true spam emails. Blocking 5 spam and 0 genuine gives precision 1 and recall 0.5. Blocking 9 spam and 3 genuine gives precision 0.75 and recall 0.9. The corrected feedback distinguishes both denominators when the filters block different totals. For evm-cancellation, (+20−20)/2 = 0 but both absolute errors are 20 thousand pounds, so the revised distractor makes a demonstrably false individual claim. For evm-recall-count-say, clearing all 1,000 transactions when 2 are fraud yields 998/1000 accuracy and 0/2 fraud recall. Catching one yields 999/1000 and 1/2 respectively. The revised rubric accepts the same explanation in both cases.
