# Answer-field review for activation-functions

The field paths below are relative to each exercise ID in `content/exercises/activation-functions.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](activation-functions-blind.md).

- `act-stacking-stays-straight-basics` · `options[a,b,c,d], solution` — Layer composition collects all matrices and biases into one affine map. No bounding, lookup step or changing slope arises merely from depth.
- `act-relu-sigmoid-tanh-basics` · `options[a,b,c,d], solution` — Activation acts on preactivation; input weight, loss gradient and prediction penalty are different quantities.
- `act-slopes-basics` · `options[a,b,c,d], solution` — Derivative with respect to the activation input tracks local response. Feature angle, residual and loss derivative with respect to a weight each measure another quantity.
- `act-check-relu` · `accept, regex, solution` — ReLU clips −1.5 and preserves 0 and 2. Tuple decimal pattern matches componentwise values; accept also retains documented historical bare and bracket variants.
- `dx-dl-2` · `options[a,b,c], solution` — Substitution works for vector layers via matrix multiplication. Corrected distractor b feedback to specify nonlinear activation.
- `act-sigmoid-deriv` · `answer, tolerance, common_wrong, hints, solution` — p(1−p)=1/4−(p−.5)² peaks at .25. Wrong .5 is the output and 1 a positive ReLU slope.
- `act-vanishing` · `answer, tolerance, hints, solution` — (1/4)^10≈9.536743×10^−7; three-digit 9.54e−7 is within tolerance while neighbouring 9.53/9.55e−7 are outside.
- `act-review-deriv` · `options[a,b,c], solution` — At z=3 slope 1, z=−3 slope 0. Outputs 3,0 or a negative signed slope do not follow the piecewise derivative.
- `act-explain` · `rubric[r1,r2], exemplar` — Removed unrelated dead-unit grading criterion. Remaining criteria and exemplar explain affine collapse and Δactivation≈slope×Δscore.
- `act-explain-layers` · `rubric[r1,r2,sigmoid-slope], exemplar` — Removed unasked-for dead-unit grading criterion. Example still illustrates the broader lesson and the graded answer covers affine collapse plus ReLU and sigmoid local responses.
- `actp-stack-collapse` · `options[a,b,c], solution` — 3(4x+2)−1=12x+5; composition multiplies slopes.
- `actp-collapse-template` · `hints, solution, answer_expr, params, tolerance, common_wrong` — Substitution gives intercept dc+e. At c=e=1,d=2 both wrong expressions c+e and dc are 2, distinct from the key 3. Revised dc diagnostic to describe the correct operation without attributing a possibly wrong error route.
- `actp-why-not-more-layers` · `options[a,b,c,d], solution` — Any number of affine compositions stays affine. More layers than inputs or nonzero biases do not change that fact.
- `actp-what-bends` · `options[a,b,c,d], solution` — Larger weights, more affine layers and constants still form an affine rule. A nonlinear activation allows changing slope.
- `actp-linear-candidate` · `options[a,b,c], solution` — Only affine activation guarantees affine output for all weights. Qualified b and c explanations with identity-weight examples, since zero output weights can mask either nonlinearity.
- `actp-robot-linear` · `options[a,b,c,d], solution` — In one dimension affine slope is constant, so three layers cannot fit the changing annotation-time slope exactly.
- `actp-relu-values` · `options[a,b,c,d], solution` — ReLU(−3,1.5,0)=(0,1.5,0); absolute value, step and identity supply distinct distractors.
- `actp-relu-sum-template` · `hints, solution, answer_expr, params, tolerance, common_wrong` — z1<0 and z2,z3>0 throughout the grid. Sum equals z2+z3, strictly between raw-score sum and absolute-score sum.
- `actp-sigmoid-template` · `hints, solution, answer_expr, params, tolerance, common_wrong` — For z≠0 complementary sigmoid values differ; .0005 tolerance admits the requested rounding. Odds 1/(1+exp(−z)) produce .731 at z=1.
- `actp-relu-bend` · `answer, tolerance, common_wrong, hints, solution` — x=0 gives u=−2, then output 1. Omitting clipping yields −5 and using abs yields 7.
- `actp-why-sigmoid-output` · `options[a,b,c,d], solution` — The step is locally constant at a strictly positive score whereas sigmoid has positive derivative. An input-weight change can affect loss through that path.
- `actp-tanh-range` · `options[a,b,c,d], solution` — For finite z, tanh stays strictly between −1 and 1, odd at zero. ReLU and sigmoid have different ranges/centres.
- `actp-relu-slope` · `options[a,b,c], solution` — Derivative on the open negative branch equals zero; no derivative-at-zero convention is involved.
- `actp-sigmoid-slope-template` · `hints, solution, answer_expr, params, tolerance, common_wrong` — s=.1,.2,…,.9 has derivative s(1−s), distinct from positive s, and largest at .5.
- `actp-nudge-estimate` · `answer, tolerance, common_wrong, hints, solution` — Linearization .5+.25×.2=.5500, whereas direct sigmoid gives .5498 and change alone .05. Separate wrong ranges do not accept the key.
- `actp-why-saturation` · `options[a,b,c,d], solution` — .999×.001=.000999 gives small positive slope. Sigmoid does not clip, round or follow tanh's squared-output derivative.
- `actp-tanh-slope` · `answer, tolerance, common_wrong, hints, solution` — 1−(.5)²=.75. Dropping the square gives .5 and squaring alone gives .25.
- `actp-dead-unit` · `options[a,b,c], solution` — On all strictly negative observed scores, ReLU output and derivative are zero; this path sends no data loss gradient back to its inputs.
- `actp-stack-self-explain` · `options[a,b,c,d], solution` — The slopes multiply and neither intercept changes that derivative. Doubling the larger slope is a numerical coincidence in the given example.
- `actp-equal-steps` · `options[a,b,c,d], solution` — Finite differences 3,3,6 rule out an affine function; increasing or negative values are independently compatible with affine maps.
- `actp-squash-self-explain` · `options[a,b,c,d], solution` — e^−2≈.1353 means 1/1.1353≈.8808. Subtracting, rounding or a .881 cap does not give the sigmoid rule.
- `actp-nudge-self-explain` · `options[a,b,c,d], solution` — The tangent at z=0 yields .025 vs actual .02498 for Δz=.1. Local derivative .25 is neither global nor an output.
- `act-recall-stack-say` · `rubric[collapse,bend], exemplar` — Both rubric criteria present in exemplar: one weighted sum plus bias per output, nonlinearity enabling a bend.
- `act-recall-stack-contrast` · `options[a,b,c], solution` — Only nonlinearity enables changing finite differences across equal input steps; affine offsets and composition cannot.
- `act-recall-stack-formula` · `answer, variables, solution` — a(cx+d)+e=acx+ad+e, so the intercept is ad+e independent of c.
- `act-recall-curves-say` · `rubric[positive,zero], exemplar` — Both positive identity branch and zero for nonpositive are present in exemplar.
- `act-recall-curves-contrast` · `options[a,b,c,d], solution` — Only tanh is smooth, zero at origin and signed. ReLU and step fail smoothness/sign; sigmoid is positive.
- `act-recall-curves-formula` · `answer, variables, solution` — 1/(1+exp(−z)) has midpoint .5 and positive derivative.
- `act-recall-slope-say` · `rubric[meaning,saturation], exemplar` — The exemplar and criteria cover derivative relative to the score and vanishing local derivative in both saturation tails.
- `act-recall-slope-contrast` · `options[a,b,c,d], solution` — For positive z, ReLU is the identity. Tanh and sigmoid saturate, and step stays constant.
- `act-recall-slope-formula` · `answer, variables, solution` — Using sigmoid output s as variable gives s−s² across all sampled s.
- `actp-centered-command` · `options[a,b,c], solution` — Tanh preserves sign, crosses at zero and remains bounded; ReLU is unbounded above, sigmoid positive at zero.

Independent correction check. An affine map followed by another affine map gives d(ax+c)+e=da·x+(dc+e). A step or square between them permits a nonlinear output when both outer and inner weights are nonzero; if the output weight is zero the network is constant. Thus the revised distractor feedback distinguishes possibility from guarantee. Neither composing the affine expressions nor explaining why a bend needs nonlinearity requires identifying a dead ReLU. The revised rubrics grade the requested tasks.
