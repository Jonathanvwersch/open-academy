# Answer-field review for autodiff

The field paths below are relative to each exercise ID in `content/exercises/autodiff.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](autodiff-blind.md).

- `ad-recording-basics` · `options[a,b,c,d], solution` — Under eager recording, executed dependencies and saved operands/outputs support the later derivative calculation. No future weights or alternative branches are recorded.
- `ad-record-why-save` · `options[a,b,c,d], solution` — Square needs signed e for 2e. Its output 4 happens to equal its derivative at e=2 but does not generally.
- `ad-record-value` · `params, answer_expr, tolerance, hints, solution` — For all grid triples evaluate wx−y then square; solution now renders the actual generated numerical answer as well as the procedure.
- `ad-record-constants` · `options[a,b,c,d], solution` — Tracked w makes product differentiable with respect to w. Constant x need not receive a gradient but is the backward multiplier.
- `ad-record-branch` · `options[a,b,c,d], solution` — At w=2 dynamic execution follows only the ×3 branch. It does not sum two branches or omit both.
- `ad-record-robot` · `options[a,b,c,d], solution` — Both q→a→b and q→b affect the square. Dropping either gives the wrong accumulated adjoint.
- `ad-reverse-basics` · `options[a,b,c,d], solution` — Qualified the target leaves as tracked leaves affecting the loss, consistent with the earlier fixed-input example. Reverse rule multiplies local slopes and adds branches without taking an optimizer or finite-difference step.
- `ad-reverse-why-multiply` · `options[a,b,c,d], solution` — Although L=4 coincides with dL/dz=4, the actual chain factors are ∂L/∂z=4 and ∂z/∂w=3.
- `ad-reverse-gradient` · `params, answer_expr, tolerance, hints, solution` — ∂L/∂w=2(wx−y)x. Solution now gives the numerical result for each generated w,x,y, including zero residual.
- `ad-reverse-update` · `options[a,b,c,d], solution` — Parameter 2 and gradient 12 occupy separate storage. Backward alone neither subtracts the gradient nor clears it.
- `ad-reverse-accumulate` · `params, answer_expr, tolerance, hints, solution` — Across old=−3…3 and new=1…5 the signed accumulator is old+new. Revised solution renders that final number.
- `ad-reverse-robot` · `params, answer_expr, tolerance, hints, solution` — L=(3q)² yields derivative 18q on all four draws, consistent with local contributions 2 and 1 into b.
- `ad-modes-basics` · `options[a,b,c,d], solution` — Ordinary directional forward sweeps count input axes. Reverse counts one retained primal pass plus output seeds. Each pass internally traverses operations.
- `ad-modes-why-two` · `options[a,b,c,d], solution` — Two seeds differentiate u and v successively, not two arithmetic operations or sign corrections.
- `ad-modes-forward-count` · `answer, tolerance, common_wrong, hints, solution` — Four input directions each reach both outputs. Wrong 2 counts reverse sweeps, 3 adds the reverse recording, 8 counts pairs.
- `ad-modes-same-slopes` · `options[a,b,c,d], solution` — For s=uv, ordered gradient (v,u)=(3,2) for either mode. Sign, index order and value 6 do not replace these derivatives.
- `ad-modes-reverse-count` · `params, answer_expr, tolerance, hints, solution` — Across all generated input/output counts, a single record serves all output seeds. Added actual 1+outputs calculation to displayed solution.
- `ad-modes-robot` · `options[a,b,c,d], solution` — One forward seed for one input supplies three derivatives; summing outputs for one reverse seed would lose their separate contributions.
- `ad-explain` · `rubric[record,reverse,weights], exemplar` — Criteria and exemplar cover actual operations/dependencies and saved operands, reverse chain rule/branch addition and unchanged weights.
- `ad-recall-record-say` · `rubric[graph,save], exemplar` — Both rubric entries cover recording executed dependencies and saving numeric values required by their local rules.
- `ad-recall-record-contrast` · `options[a,b,c], solution` — Only the executed branch has runtime operations and values. Future input changes require another run.
- `ad-recall-record-contrast2` · `options[a,b,c], solution` — x is ∂(wx)/∂w. w would be the other partial; wx is the forward output.
- `ad-recall-reverse-say` · `rubric[order,add], exemplar` — Both order from scalar loss and summation of arriving contributions appear in exemplar.
- `ad-recall-reverse-contrast` · `options[a,b,c], solution` — Specified accumulation semantics add newly computed derivative to prior value, with no automatic reset or overwrite.
- `ad-recall-reverse-formula` · `answer, variables, solution` — The chain product gives 2(wx−y)x, with x factor inside and outside the residual at appropriate stages.
- `ad-recall-modes-say` · `rubric[forward,reverse], exemplar` — Exemplar gives one Jacobian column per ordinary forward seed and one row per reverse output seed.
- `ad-recall-modes-contrast` · `options[a,b,c], solution` — Forward 1 pass vs 1 recording +4 reverse=5 for this one-input four-output Jacobian.
- `ad-recall-modes-formula` · `answer, variables, solution` — 1+o correctly gives 2,5,13 on the explicit examples 1,4,12.
- `ad-record-squared-input` · `options[a,b,c], solution` — L=e² loses sign; reverse square needs saved e for local multiplier 2e, distinct from arriving adjoint.
- `ad-rebuild-before-backward` · `options[a,b,c], solution` — Engine releases its record, not only leaf gradients. Recompute loss at the same w before second backward; reading scalar or clearing destination does not recreate dependencies.
- `ad-mode-count-with-recording` · `answer, tolerance, solution` — Reverse requires seven passes and forward four, hence three additional passes under stated counting convention.

Independent correction check. ad-record-value composes z=wx, e=z−y and L=e²; its displayed forward result is a loss rather than a gradient. ad-reverse-gradient uses dL/dw=2(wx−y)x. ad-reverse-accumulate returns previous stored gradient plus the new derivative. ad-modes-reverse-count returns 1+number_of_outputs for a retained recording and scalar-output reverse seeds. These agree with the numerical answers in the independently solved cases. In ad-reverse-basics a leaf must be tracked to accumulate a gradient in the stated engine.
