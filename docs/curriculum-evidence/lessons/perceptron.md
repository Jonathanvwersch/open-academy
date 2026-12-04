# Perceptron

[Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §6.1 provides the XOR construction. The sign and zero convention in this lesson are defined by its threshold.

| Passage and checked fields | Verification |
|---|---|
| perc-score-and-step — tldr L20, explain L24, From a score to a decision L25, figure/accessible description L36, The perceptron in symbols L64, Three houses L74, worked L83 | The displayed threshold assigns zero to the no class. Converting 250 m² gives x₁=2.5 and score 2×2.5−1−1=3, a yes. The diagram closes the no dot at zero and leaves the yes dot open. |
| perc-straight-boundary — tldr L110, explain L114, Every house on one map L115, figure/accessible description L122, The decision boundary L150, Which side says yes L158, Turning and sliding the line L177, worked L183 | The line 2x₁−x₂−1=0 intercepts the horizontal axis at .5 and passes through (2,3). Moving by w increases score by ‖w‖²=5. The boundary point (1,1) is no as specified. Changing the bias moves a nondegenerate line parallel to itself. |
| perc-and-or-xor — tldr L215, explain L219, Houses described by yes or no L220, figure/accessible description L234, Rules one line can split L281, Limitations L294, worked L301 | AND and OR respectively cut off the upper right and lower left corners using sums above 1.5 and .5. For XOR, positive scores at (1,0),(0,1) sum to w₁+w₂+2b>0, whereas nonpositive scores at (0,0),(1,1) sum to the same expression ≤0. The third diagram labels all four corners correctly. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
