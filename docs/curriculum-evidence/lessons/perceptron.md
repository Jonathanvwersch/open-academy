# Perceptron

[Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §6.1 provides the XOR construction. The sign and zero convention in this lesson are defined by its threshold.

| Passage and checked fields | Verification |
|---|---|
| perc-score-and-step — tldr L20, explain L24, From a score to a decision L25, figure/accessible description L36, The perceptron in symbols L64, Three houses L74, worked L83 | The displayed threshold assigns zero to the no class. Converting 250 m² gives x₁=2.5 and score 2×2.5−1−1=3, a yes. The diagram closes the no dot at zero and leaves the yes dot open. |
| perc-straight-boundary — tldr L110, explain L114, Every house on one map L115, figure/accessible description L122, The decision boundary L150, Which side says yes L158, Turning and sliding the line L177, worked L183 | The line 2x₁−x₂−1=0 intercepts the horizontal axis at .5 and passes through (2,3). Moving by w increases score by ‖w‖²=5. The boundary point (1,1) is no as specified. Changing the bias moves a nondegenerate line parallel to itself. |
| perc-and-or-xor — tldr L215, explain L219, Houses described by yes or no L220, figure/accessible description L234, Rules one line can split L281, Limitations L294, worked L301 | AND and OR respectively cut off the upper right and lower left corners using sums above 1.5 and .5. For XOR, positive scores at (1,0),(0,1) sum to w₁+w₂+2b>0, whereas nonpositive scores at (0,0),(1,1) sum to the same expression ≤0. The third diagram labels all four corners correctly. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L333 | perc-score-and-step | With the stated strict positive threshold, score zero is class zero. This detail matters on a boundary point. |
| Bullet 2, L334 | perc-straight-boundary | The score stays constant along every vector orthogonal to w; moving in +w raises it. A bias shift translates this boundary for fixed w. |
| Bullet 3, L335 | perc-and-or-xor | XOR’s positive midpoint coincides with the negative pair’s midpoint, ruling out a strictly separating affine boundary. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/perceptron.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With score w·x+b, a threshold at zero partitions space by a hyperplane; the predicted label depends on the learner's stated tie convention.

- Opening L13 (“A perceptron is a simple artificial neuron that…”) → perc-score-and-step, L66 (“An artificial neuron computes a weighted sum plus a bias, then…”).
- Opening L15 (“Should we go and see a house that's for sale?…”) → perc-and-or-xor, L283 (“A perceptron says yes on one side of a straight line, so it can…”).
- Recap L7, dot-product. (1,2)·(3,4)=11. Doubling one vector doubles the dot product. Dividing by both nonzero lengths removes this scale dependence. [Prerequisite lesson](../../../content/lessons/dot-product.yaml).
- Recap L9, linear-regression. For w=(2,−1), x=(3,4), b=1, prediction is 3. Writing many x as rows applies this same coefficient vector to every row. [Prerequisite lesson](../../../content/lessons/linear-regression.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| perc-score-and-step | L21 → L66, L22 → L98, L23 → L70 | L36, Size x1 is multiplied by 2 and distance x2 by minus 1, the two pieces… (visible labels include size x₁, step, yes) |
| perc-straight-boundary | L111 → L156, L112 → L156, L113 → L156 | L122, A map of houses with size x1, in hundreds of square metres, along the… (visible labels include 1, distance x₂ (km), no side) |
| perc-and-or-xor | L216 → L283, L217 → L228, L218 → L322 | L234, Three squares, each with corners (0,0), (1,0), (0,1) and (1,1). AND… (visible labels include AND, x₁, no single line) |
