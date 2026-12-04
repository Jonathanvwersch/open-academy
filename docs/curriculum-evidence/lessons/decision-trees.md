# Decision trees

[James et al., ch. 8, classification trees, OOB estimation, forests and boosting](https://hastie.su.domains/ISLR2/Slides/Ch8_Tree_Based_Methods.pdf)

| Passage and checked fields | Verification |
|---|---|
| dt-follow-tests — tldr L21, explain L25, One test at a time L26, What the leaf predicts L34, figure/accessible description L39, worked L63, Python L78 | The code follows 3>1 and 3≤3 to predict Urgent. A leaf pools its training targets. |
| dt-score-split — tldr L99, explain L103, How mixed are the labels? L104, figure/accessible description L119, How much uncertainty remains? L150, worked L161, Python L182 | Parent entropy with six routine and two urgent is .811 bits. For split at one, residual entropy .5 gives gain .311. For split at three, (6/8)H(2/3)≈.689 leaves gain .123. Code agrees. |
| dt-grow-tree — tldr L202, explain L206, Choose a split in each group L207, figure/accessible description L216, Limitations L239, worked L244 | The pruned tree has one validation mistake versus two for the candidate that perfectly classifies the training set. The leaf majority uses the specified tie rule. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L265 | dt-follow-tests | At a classification leaf, predicting the most frequent class minimizes its empirical error. The mean minimizes sum of squared errors at a regression leaf. |
| Bullet 2, L266 | dt-score-split | Threshold 1 leaves weighted entropy .5 and gains ≈.311 bits; threshold 3 gains ≈.123, so the first wins. |
| Bullet 3, L267 | dt-grow-tree | The example’s smaller tree misses one validation report to the larger tree’s two; training purity alone would choose the larger one. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/decision-trees.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A fixed split partitions rows by its feature test. A leaf predicting the mean minimizes within-leaf squared error.

- Opening L14 (“A decision tree is a prediction model made of…”) → dt-follow-tests, L28 (“In a binary decision tree , each test sends an input down…”).
- Opening L16 (“A bug report describes a software problem. A…”) → dt-follow-tests, L32 (“Suppose developers attach automated checks to bug reports, such…”).
- Recap L6, supervised-learning. A labeled pair (x,y) supplies the target against which the model prediction is scored. New examples need no target for inference. [Prerequisite lesson](../../../content/lessons/supervised-learning.yaml).
- Recap L8, information-theory. A pure leaf has entropy −1×log₂1=0. Two equally likely labels give 1 bit. [Prerequisite lesson](../../../content/lessons/information-theory.yaml).
- Recap L10, train-test-split. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split. [Prerequisite lesson](../../../content/lessons/train-test-split.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| dt-follow-tests | L22 → L70, L23 → L74, L24 → L74 | L39, The root tests whether failed jobs are at most 1. Yes goes to… (visible labels include Failed jobs ≤ 1?, Routine, No) |
| dt-score-split | L100 → L152, L101 → L108, L102 → L160 | L119, Two separate candidate splits. At threshold 1 the left group has 4… (visible labels include First candidate, Second candidate, 0 Urgent) |
| dt-grow-tree | L203 → L209, L204 → L209, L205 → L243 | L216, After the split at 1 failed job, the left leaf has 4 routine reports.… (visible labels include Failed jobs ≤ 1?, 2 Routine, No) |
