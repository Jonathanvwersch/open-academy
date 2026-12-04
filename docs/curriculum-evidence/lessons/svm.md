# Svm

[James et al., ch. 9, margins, kernels and hinge loss](https://hastie.su.domains/ISLR2/Slides/Ch9_Support_Vector_Machines.pdf)

| Passage and checked fields | Verification |
|---|---|
| svm-score-distance — tldr L22, explain L26, Which class does the score predict? L27, From scores to distances L35, A line for support tickets L51, figure/accessible description L58, worked L76 | At (7,2) positive-label functional margin 6 divided by weight norm 2 gives signed distance 3; boundary lies at x₁=4. |
| svm-hard-margin — tldr L102, explain L106, Which line leaves more room? L107, figure/accessible description L116, A rule for choosing weights L145, When no line separates the classes L153, worked L156 | Closest opposing training locations 2 and 6 admit midpoint boundary 4 with geometric half-margin 2. Canonical score (x₁−4)/2 is ±1 at the supports. |
| svm-soft-margin — tldr L182, explain L187, A price for falling short L188, figure/accessible description L197, Balance gap width against hinge loss L219, worked L227 | Hinge loss max(0,1−yz) is zero beyond the correct edge. With C=1/16 the wider candidate costs 13/64 vs 1/4; at C=1/4 it costs 23/32 vs 5/8, reversing the choice. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L261 | svm-score-distance | Signed perpendicular distance is y(w·x+b)/||w|| for nonzero w. The example’s signed value 6 and weight norm 2 give distance 3. |
| Bullet 2, L262 | svm-hard-margin | Extremal opposite-class points at 2 and 6 leave a half-margin of two about boundary 4. |
| Bullet 3, L263 | svm-soft-margin | Only examples with functional margin below 1 incur hinge cost. Increasing C weights their shortfalls more heavily relative to the norm penalty. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/svm.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With score w·x+b, the boundary is score zero and y times score is the signed functional margin for labels ±1.

- Opening L15 (“A support vector machine (SVM) is a classifier…”) → svm-score-distance, L33 (“Here \mathbf x is the input vector, \mathbf w holds the weights,…”).
- Opening L17 (“Both logistic regression and a linear SVM can…”) → svm-score-distance, L29 (“Like logistic regression, a linear SVM begins with a weighted…”).
- Recap L7, convex-optimization. If a feasible y had strictly smaller objective than local minimizer x, every small move (1−t)x+ty toward y would decrease it by convexity, a contradiction. [Prerequisite lesson](../../../content/lessons/convex-optimization.yaml).
- Recap L9, logistic-regression. Sigmoid(0)=.5 and sigmoid(ln 3)=.75. Its probability rises with the scalar score, with finite real input yielding strictly between 0 and 1. [Prerequisite lesson](../../../content/lessons/logistic-regression.yaml).
- Recap L11, linear-regression. For w=(2,−1), x=(3,4), b=1, prediction is 3. Writing many x as rows applies this same coefficient vector to every row. [Prerequisite lesson](../../../content/lessons/linear-regression.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| svm-score-distance | L23 → L33, L24 → L83, L25 → L87 | L58, A ticket that needs escalation has seven flagged phrases and two… (visible labels include Boundary, Thread replies, Flagged phrases) |
| svm-hard-margin | L103 → L109, L104 → L109, L105 → L109 | L116, Four tickets are plotted by flagged phrases and thread replies. A… (visible labels include Edge, 2, Rings show the support…) |
| svm-soft-margin | L183 → L225, L184 → L216, L185 → L190, L186 → L242 | L197, The loss falls from two to zero as the functional margin rises from… (visible labels include 2, 0, Hinge loss) |
