# Evaluation metrics

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| evm-count — tldr L20, explain L24, Count each pair of actual and predicted labels L25, figure/accessible description L39, Measure the fraction of correct predictions L52, worked L58 | (TP,FN,FP,TN)=(6,4,2,88) gives .94 accuracy. Always-negative gives .90 while missing every fraud. |
| evm-catch — tldr L84, explain L89, Of the flagged transactions, how many were fraudulent? L90, Of the fraudulent transactions, how many did we catch? L98, Flag everything or flag just one L108, Which mistakes cost more? L122, worked L127 | Precision 6/8=.75 and recall 6/10=.60 have different denominators. Appropriate tradeoffs depend on the cost of the two errors. |
| evm-numbers — tldr L152, explain L157, Measure numerical errors L158, Average the sizes of the misses L180, Square each miss before averaging L186, Why take a square root? L201, worked L208 | Equal MAE 10 can conceal different squared errors: MSE 100 versus 400, RMSE 10 versus 20. The root restores target units. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L232 | evm-count | Counting 94 correct of 100 can conceal four missed frauds out of ten. |
| Bullet 2, L233 | evm-catch | The precision 6/8 uses eight flags as denominator, and .60 recall uses ten actual positives. |
| Bullet 3, L234 | evm-numbers | The cases with errors (10,10,10,10) and (0,0,0,40) both give MAE 10 but RMSEs 10 and 20 respectively. |
| Bullet 4, L235 | evm-catch, evm-numbers | Choosing the metric on the final test set would also use that set for selection. The fraud example distinguishes the costs of a miss and a false flag. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/evaluation-metrics.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Among 100 rows with one positive, an all-negative classifier has 99% accuracy and zero recall. The metric choice changes what the reported score means.

- Opening L12 (“An evaluation metric scores a model's…”) → evm-catch, L124 (“When missing fraud is costly, look for high recall. Also check…”).
- Opening L14 (“A fraud detector is a classifier , a model that…”) → evm-count, L29 (“In binary classification , there are two labels. Call the one we…”).
- Recap L6, loss-functions. Residuals +2 and −2 average to zero, while MAE and MSE are 2 and 4. The chosen training loss controls how examples contribute. [Prerequisite lesson](../../../content/lessons/loss-functions.yaml).
- Recap L8, train-test-split. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split. [Prerequisite lesson](../../../content/lessons/train-test-split.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| evm-count | L21 → L27, L22 → L54, L23 → L70 | L39, Confusion matrix. Columns are Predicted fraud and Predicted… (visible labels include Predicted, Actual, 88 (TN)) |
| evm-catch | L85 → L92, L86 → L126, L87 → L106, L88 → L136 | No embedded SVG |
| evm-numbers | L153 → L160, L154 → L182, L155 → L188, L156 → L203 | No embedded SVG |
