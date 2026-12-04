# Perceptron assessment verification

Compared all 39 independently recorded responses with revealed fields. Production gradeExercise accepted all deterministic responses, returned the correct flags for every MC option, and distinguished a correct submission and an offset of +1 on every legal template input. The numeric checks also replayed every defined common-wrong feedback message for the template grids. Four explanatory cards were checked against their criteria.

- `percp-score-reason` — Option b's original capping language could correctly describe the upper bound on the output. The repaired distractor defines the clipping operation at .4, where clipping returns .4 and the step returns 1. Rounding would return 3 for the worked score; counting positive weights is unrelated to the bias and inputs.
- `percp-boundary-reason` — The origin gives z=b=−1; it need not lie on a boundary and testing it changes neither w nor the zero scores on the line.
- `percp-xor-reason` — XOR forces b≤0 and both wᵢ+b>0; hence w₁+w₂+b>−b≥0. This contradicts the fourth label and neither changes the boundary geometry nor requires both weights negative.
- `perc-score-and-step-basics` — A weighted sum alone is a real score. Copying nearest labels is another algorithm, and simply summing the coordinates omits the bias and weights. Only the keyed choice includes the step.
- `perc-straight-boundary-basics` — A nonzero bias excludes the origin from the boundary. z=b instead means w·x=0. All positive outputs occupy a half-space, and a line connecting sample points does not define the zero set.
- `perc-and-or-xor-basics` — The midpoint of the yes segment equals the midpoint of the no segment. Negativity of weights poses no constraint; two input coordinates and two output labels already suffice to specify XOR.
- `perc-check-1` — The wrong-answer feedback identifies 1.5 as the correct intermediate score. Strictly positive maps to 1.
- `dx-dl-1` — The wrong-answer feedback correctly identifies −.5 as the intermediate score. Nonpositive maps to 0.
- `perc-xor` — For a constant perceptron XOR also fails; for nonzero weights the two diagonal segments intersect. Negative weights are legal and multiple input patterns can produce output one.
- `perc-boundary` — Setting the horizontal-axis ordinate to zero gives the solution. The intercept remains 2 for the given bias and nonzero horizontal coefficient.
- `perc-review-and` — Comparing truth tables at (1,1) and the two singleton inputs distinguishes OR from AND and from the asymmetric sign-weight foil.
- `perc-explain` — The exemplar addresses the weighted sum, strict step and XOR geometry. The optional bias criterion follows because the normal direction is fixed; the exemplar can earn it by stating that translation.
- `percp-output` — Both hints separate scoring from thresholding. The .5 targeted error returns the actual intermediate score; doubling a weight or forgetting −.5 would change this calculation.
- `percp-score-template` — All 784 legal draws checked. Omitting bias and reversing the second contribution are distinct wrong rules under the constraint. The hint and formatted solution add the bias once after weighting the measurements.
- `percp-score-zero` — Zero is defined and nonpositive; neither .5 as a probability nor an inclusive step satisfies the written strict rule.
- `percp-weight-sign` — Finite difference at fixed size gives Δz=−Δdistance. The bias cancels; the first weight scales only size.
- `percp-why-bias` — For every house replacing b by b−2 replaces z by z−2. Scores of far-from-boundary houses also move even if their binary outputs remain fixed.
- `percp-robot-gripper` — Coefficients 3 and −2 multiply changing features; −1 is an intercept and p,d are input measurements.
- `percp-boundary-meaning` — The zero level set neither maximizes the score nor equals the whole positive side. A line with normal w need not pass through the origin or point along w.
- `percp-crossing-template` — All 36 legal draws checked against −b/w₁; b/w₁ has the opposite sign since sampled b<0 and w₁>0. Both hints specify the required zero ordinate and score.
- `percp-which-side` — Scores for the four options in a,b,c,d order are .5, −.2, −.2, −.2. Only the positive one qualifies.
- `percp-bias-shift` — Writing x₂=2x₁+b gives unchanged slope 2 and a downward shift of 1. No rotation, label swap on an unchanged line, or curvature.
- `percp-why-straight` — Multiplying weights still yields an affine zero set, and a change of bias changes its location only. Inputs remain real coordinates until after scoring.
- `percp-no-curve` — Both coordinates are raw positions. For a bounded disk, all faraway positions must get zero; any nonconstant half-plane contains some arbitrarily distant accepted position.
- `percp-xor-why` — The geometric XOR proof applies irrespective of feature names. The ability to threshold on two flags or to use negative coefficients does not imply separability.
- `percp-count-yes-template` — All 310 legal combinations compared with explicit enumeration of the four corners. Both hints enumerate raw scores before counting decisions; strict positivity determines acceptance.
- `percp-or-bias` — Biases −1.5, .5 and −2.5 give respectively AND, all positive and all nonpositive; −.5 alone gives the OR table.
- `percp-nand-output` — The targeted wrong entry −.5 is the score for two present features. The key applies the step; the other three bit patterns have positive scores.
- `percp-which-pattern` — The solution constructs a separating line for a single corner. The two alternative diagonal pairs are XOR/XNOR and share the midpoint obstruction.
- `percp-robot-bumpers` — For a single positive flag, the AND distractor misses the desired escalation; for two positive flags the OR distractor escalates incorrectly.
- `perc-recall-score-say` — The exemplar earns both criteria: pairwise products plus one bias, and a strict sign comparison treating zero as output zero.
- `perc-recall-score-contrast` — The step is constant throughout z>0; neither the score difference nor a sign change occurs in the outputs.
- `perc-recall-score-formula` — The answer expression matches the bilinear score plus intercept; w=(1,−2),x=(3,4),b=5 gives zero and distinguishes adding weights in place of multiplying matching inputs.
- `perc-recall-boundary-say` — Both rubric rows match the zero level set and parallel shift. Fixed nonzero w prevents a degenerate boundary in this question.
- `perc-recall-boundary-contrast` — At x+εw the increase is ε||w||². The opposite move is negative; a perpendicular one preserves the zero score.
- `perc-recall-boundary-formula` — Rearranging w₁x₁+w₂x₂+b=0 gives the displayed answer precisely when w₂≠0, which the stem states.
- `perc-recall-xor-say` — The exemplar and rubric require exactly-one and geometric nonseparability. Both are established by the four labels and shared midpoint.
- `perc-recall-xor-contrast` — At (0,0) OR and XOR are both false and NAND true. At (1,1) AND is true and NAND false. The wrong-option feedback uses these distinctions.
- `perc-recall-xor-formula` — The NAND gate is positive at both singleton inputs and negative at (1,1). At (0,0) the final OR-AND circuit has zero regardless, but making the second gate negative there would itself require XOR. Thus a second single perceptron must compute NAND.

A second reviewer checked the rewritten percp-score-reason option b at score 3 (both rules give 1) and .4 (clipping gives .4, stepping gives 1). The grader rejects b with feedback explaining this distinction.
