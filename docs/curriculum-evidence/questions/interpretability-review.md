# interpretability assessment review

Derived each direct effect by linearity using the supplied vectors. These conclusions assume the direct linear readout or the specific intervention described by the question.

- `interp-write-basics` · options, solution — Scalar multiplies the write; the vector also matters. Submitted blind response to the grader: 1.
- `interp-write-self` · options, solution — Every other source has zero second component. Submitted blind response to the grader: 1.
- `interp-write-code` · solution, answer — 2−3. Submitted blind response to the grader: 1. Python replay printed -1.0 on the supplied inputs.
- `interp-write-template` · solution, answer_expr — 3+15. Submitted blind response to the grader: 1. All 6 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `interp-write-reverse` · options, solution — wv+(1−w)(−v) vanishes at w=1/2. Submitted blind response to the grader: 1.
- `interp-write-transfer` · solution, answer — 2+0+3. Submitted blind response to the grader: 1.
- `interp-write-recover-weight` · solution, answer — Second coordinate forces w₂=w₃; first gives w₁−w₂=1/4; sum one gives w₂=1/4. Submitted blind response to the grader: 1.
- `interp-score-basics` · options, solution — A linear score reads the head write via its inner product with the score vector. Submitted blind response to the grader: 1.
- `interp-score-self` · options, solution — Linearity uses the same candidate row on both summands. Submitted blind response to the grader: 1.
- `interp-score-code` · solution, answer — [1,4]·[3,−2]. Submitted blind response to the grader: 1. Python replay printed -5 on the supplied inputs.
- `interp-score-template` · solution, answer_expr — [6,0]·[2,1]. Submitted blind response to the grader: 1. All 4 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `interp-score-zero` · options, solution — Orthogonality to yes imposes no constraint on other rows or residual inputs. Submitted blind response to the grader: 1.
- `interp-score-transfer` · solution, answer — Final (3,−2); comma −3, bracket −4. Submitted blind response to the grader: 1.
- `interp-score-compare-direct` · solution, answer — News contribution −1, sports 8. Submitted blind response to the grader: 1.
- `interp-test-basics` · options, solution — Same input and parameters; intervene on that head only. Submitted blind response to the grader: 1.
- `interp-test-self` · options, solution — Residual bypass carries input independent of the head write. Submitted blind response to the grader: 1.
- `interp-test-code` · solution, answer — Gap score vector (1,2) dotted with (3,1). Submitted blind response to the grader: 1. Python replay printed 5 on the supplied inputs.
- `interp-test-template` · solution, answer_expr — (3−1,1−1)·(5,−1). Submitted blind response to the grader: 1. All 4 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `interp-test-rise` · options, solution — Gap increases by one yet remains negative. Submitted blind response to the grader: 1.
- `interp-test-transfer` · solution, answer — (2,−1)·(3,1). Submitted blind response to the grader: 1.
- `interp-test-recover-rival` · solution, answer — Initial gap 3, new gap −2, rival=6−(−2). Submitted blind response to the grader: 1.
- `interp-review-weights` · options, solution — Equal scalar multipliers on equal vectors give equal contributions. Submitted blind response to the grader: 1.
- `interp-review-keep-input` · options, solution — A positive ablated gap is the operational test on this input. Submitted blind response to the grader: 1.
- `interp-review-split-code` · solution, answer — 6+6. Submitted blind response to the grader: 1. Python replay printed 12 on the supplied inputs.
- `interp-review-weight-code` · solution, answer — −3+1. Submitted blind response to the grader: 1. Python replay printed -2.0 on the supplied inputs.
- `interp-review-head-only` · solution, answer — (2,−1)·(−1,2). Submitted blind response to the grader: 1.
- `interp-review-gap-drop` · solution, answer — 3−(−1). Submitted blind response to the grader: 1.
- `interp-review-missing-component` · solution, answer — Solve −1.5+0.75v=3. Submitted blind response to the grader: 1.
- `interp-review-original-logit` · solution, answer — 3+(−2×3+1×2). Submitted blind response to the grader: 1.
- `interp-recall-write-say` · rubric, exemplar — Routing and combined write. Compared the prompt, each criterion and exemplar with the blind explanation.
- `interp-recall-write-contrast` · options, solution — Composition of value and output maps. Submitted blind response to the grader: 1.
- `interp-recall-write-formula` · solution, variables, answer — Weights sum to one. Submitted blind response to the grader: 1.
- `interp-recall-score-say` · rubric, exemplar — Linear decomposition holds without a subsequent nonlinearity. Compared the prompt, each criterion and exemplar with the blind explanation.
- `interp-recall-score-contrast` · options, solution — Residual input only, dotted with candidate score vector. Submitted blind response to the grader: 1.
- `interp-recall-score-formula` · solution, variables, answer — Inner product. Submitted blind response to the grader: 1.
- `interp-recall-test-say` · rubric, exemplar — Downstream values may respond to the intervention. Compared the prompt, each criterion and exemplar with the blind explanation.
- `interp-recall-test-contrast` · options, solution — Zero the output vector in flight. Submitted blind response to the grader: 1.
- `interp-recall-test-formula` · solution, variables, answer — Difference of the two logits. Submitted blind response to the grader: 1.
- `interp-final` · rubric, exemplar — Direct contribution versus necessity. Compared the prompt, each criterion and exemplar with the blind explanation.

Independent execution of the displayed Python implementations:

- interp-write-code: printed -1.0.

- interp-score-code: printed -5.

- interp-test-code: printed 5.

- interp-review-split-code: printed 12.

- interp-review-weight-code: printed -2.0.
