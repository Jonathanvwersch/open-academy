# Evaluation metrics

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| evm-count — tldr L20, explain L24, Count each pair of actual and predicted labels L25, figure/accessible description L39, Measure the fraction of correct predictions L52, worked L58 | (TP,FN,FP,TN)=(6,4,2,88) gives .94 accuracy. Always-negative gives .90 while missing every fraud. |
| evm-catch — tldr L84, explain L89, Of the flagged transactions, how many were fraudulent? L90, Of the fraudulent transactions, how many did we catch? L98, Flag everything or flag just one L108, Which mistakes cost more? L122, worked L127 | Precision 6/8=.75 and recall 6/10=.60 have different denominators. Appropriate tradeoffs depend on the cost of the two errors. |
| evm-numbers — tldr L152, explain L157, Measure numerical errors L158, Average the sizes of the misses L180, Square each miss before averaging L186, Why take a square root? L201, worked L208 | Equal MAE 10 can conceal different squared errors: MSE 100 versus 400, RMSE 10 versus 20. The root restores target units. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
