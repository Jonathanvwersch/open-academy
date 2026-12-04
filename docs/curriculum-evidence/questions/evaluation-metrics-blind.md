# Independent answers for evaluation-metrics

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `lab-classifier-precision` — 0.4. Predicted-positive column has 6+4, of whom 4 are true positives.
- `lab-classifier-recall` — 0.75. Nine correctly detected out of twelve actual class 2.
- `evm-recall-three-classes` — 0.25. Malware recall 6/8 minus phishing recall 5/10.
- `evm-count-basics` — a. Counts of paired predicted/observed categories.
- `evm-count-why` — b. True positives and true negatives are both correct.
- `evm-false-alarm` — c. Incorrect positive decision is a false positive.
- `evm-accuracy-template` — 0.9. (20+70)/100.
- `evm-always-fine` — a. Gets all 90 legitimate cases right and all 10 frauds wrong.
- `evm-robot-count` — b. Of 20 frauds 15 flagged and five missed; of 80 legitimate five flagged and 75 cleared.
- `evm-rare-class` — c. Predicting legitimate for all gives 99% with zero recall for fraud.
- `evm-catch-basics` — b. TP/(TP+FN) is fraction of actual fraud detected.
- `evm-catch-why` — a. Precision denominator uses flagged rows and recall denominator uses actually fraudulent rows.
- `evm-precision-template` — 0.75. 15/(15+5).
- `evm-recall-template` — 0.75. 15/(15+5) using FN.
- `evm-swapped-denominator` — c. Their 0.8 measures precision, whereas recall is 8/(8+12)=0.4.
- `evm-no-flags` — a. Precision is undefined (0/0), recall is 0/10.
- `evm-spam` — b. Requiring blocks to be trustworthy prioritizes precision, and recall reveals the missed spam.
- `evm-numbers-basics` — a. Mean of the absolute residual magnitudes.
- `evm-numbers-why` — c. Squaring makes the contributions nonnegative and grows faster for larger residuals.
- `evm-mae-template` — 14. (7+7+21+21)/4.
- `evm-rmse-template` — 14. √(28²/4).
- `evm-cancellation` — b. Average signed error measures bias; the magnitude of each error is 20.
- `evm-units` — a. MSE squares units and RMSE takes their square root.
- `evm-robot-distance` — c. Both MAEs are two minutes; RMSE A=2 vs B=4.
- `evm-explain` — Precision=6/8=0.75, so 75% of flags are real fraud. Recall=6/10=0.60, so 40% of frauds were missed. Many correct legitimate predictions account for high accuracy despite these costly misses.
- `evm-recall-count-say` — Accuracy is the proportion correctly labeled across the entire set. When fraud is rare, many correctly cleared legitimate cases can hide a low detection rate on actual fraud.
- `evm-recall-count-contrast` — b. Actual negative predicted positive.
- `evm-recall-count-formula` — (tp+tn)/(tp+tn+fp+fn).
- `evm-recall-catch-say` — Precision measures fraction of flags that are fraud. Recall measures fraction of actual fraud that is flagged.
- `evm-recall-catch-contrast` — c. Zero predicted positives gives a 0/0 ratio.
- `evm-recall-catch-formula` — tp/(tp+fp).
- `evm-recall-numbers-say` — MAE averages absolute gaps between predictions and actual prices. RMSE's square root restores price units after squaring and averaging.
- `evm-recall-numbers-contrast` — a. MSE squares residual sizes.
- `evm-recall-numbers-formula` — sqrt((e1^2+e2^2+e3^2+e4^2)/4).
