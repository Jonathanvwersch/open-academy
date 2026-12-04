# Decision trees

[James et al., ch. 8, classification trees, OOB estimation, forests and boosting](https://hastie.su.domains/ISLR2/Slides/Ch8_Tree_Based_Methods.pdf)

| Passage and checked fields | Verification |
|---|---|
| dt-follow-tests — tldr L21, explain L25, One test at a time L26, What the leaf predicts L34, figure/accessible description L39, worked L63, Python L78 | The code follows 3>1 and 3≤3 to predict Urgent. A leaf pools its training targets. |
| dt-score-split — tldr L99, explain L103, How mixed are the labels? L104, figure/accessible description L119, How much uncertainty remains? L150, worked L161, Python L182 | Parent entropy with six routine and two urgent is .811 bits. For split at one, residual entropy .5 gives gain .311. For split at three, (6/8)H(2/3)≈.689 leaves gain .123. Code agrees. |
| dt-grow-tree — tldr L202, explain L206, Choose a split in each group L207, figure/accessible description L216, Limitations L239, worked L244 | The pruned tree has one validation mistake versus two for the candidate that perfectly classifies the training set. The leaf majority uses the specified tie rule. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
