# Answer-field review for gradients

The field paths below are relative to each exercise ID in `content/exercises/gradients.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](gradients-blind.md).

- `lab-gc-downhill-coordinate` · `answer, tolerance, hints, solution` — New y=3−0.1×20=1. The hint selects the descent sign, and the x-coordinate update is irrelevant to the requested quantity.
- `grad-vector-of-partials-basics` · `options[a,b,c,d], solution` — b lists partials. a gives f, c proposes a global coordinate and d sums slopes rather than preserving the vector. Their feedback identifies these roles.
- `grad-points-uphill-basics` · `options[a,b,c,d], solution` — a follows by first-order expansion along a unit direction. b ignores u, c gives the maximum and d gives a height. c.feedback's uniqueness implicitly assumes ∇f≠0; at a critical point every unit direction attains zero.
- `grad-steepest-descent-basics` · `options[a,b,c,d], solution` — a minimizes directional derivative for equal unit lengths. b promises a global result, c counts changing coordinates, d differentiates a different objective (gradient norm).
- `grad-check-1` · `accept, regex, hints, solution` — The hinted (2x,6y) evaluates to (4,−6). The answer list and pattern allow that ordered pair, including sign and decimal variants, and exclude the reversed order.
- `dx-math-4` · `accept, regex, solution` — The partials are 2w1+3w2 and 3w1, hence (8,3). Accept and pattern place 8 before 3, including bracketed and typeset pair forms.
- `grad-core-1` · `accept, regex, hints, solution` — Hints give y²−2 and 2xy, evaluating to (−1,6). The signed pair, including Unicode minus, fits the pattern; (1,6) does not.
- `grad-descent-direction` · `options[a,b,c,d], hints, solution` — a normalizes (−3,4) with length 5, yielding slope −5. b gives +5, c 0 and d −3. The hint, solution and feedback match all formal dot products.
- `grad-review-flat` · `options[a,b,c], solution` — a is necessary for an unconstrained differentiable local minimum, since each signed coordinate direction is feasible. b infers a global point and c would yield descent by decreasing one input. The converse is not required.
- `grad-transfer-scale` · `options[a,b,c], hints, solution` — a uses contraction factors 1−200s and 1−2s. From (1,1), 0<s<.01 gives |w2'|<1, while w1 decreases by less than 2%. b wrongly asserts equal rates and c claims both slopes vanish. At s=.01, w2 reverses sign at fixed magnitude and w1 multiplies by .98.
- `grad-explain` · `rubric[what-gradient,directional,descent], exemplar` — what-gradient, directional and descent match the lesson's ordered slopes, directional products and extremal directions. f at (1.5,1) has gradient (3,4), so the exemplar's three dots are 5,0,−5. Cauchy–Schwarz gives the same extremal proof without using a cosine angle; rubric should credit this equivalent reasoning.
- `gradp-why-vector` · `options[a,b,c,d], solution` — a keeps coordinate identity. b confuses slopes with coordinates/height, c mistakes them for repeated x measurements, d uses one sum across all directions. x and y axis rates 3 and 4 already disprove d.
- `gradp-order` · `options[a,b,c,d], solution` — a fixes the swap; b sums to 7, c appends f(P)=4.25 and d wrongly zeros the x and y slopes. The two derivatives vanish together only at the origin in this quadratic.
- `gradp-compute` · `accept, regex, hints, solution` — At (1.5,1), 2x=3,4y=4. Hint selects separate partials; the regex binds 3 and 4 in that order.
- `gradp-component` · `answer, tolerance, common_wrong, solution` — 4x+y=6. common_wrong[0] 2 omits the 4x term; feedback recomputes both terms.
- `gradp-three-inputs` · `accept, regex, hints, solution` — Gradient (2x,z,y) gives (2,3,2). The hint selects all three coordinates and the regex requires that three-entry order.
- `gradp-flat-point` · `accept, regex, hints, solution` — Set both hinted entries 2x−2,2y+4 to zero, giving (1,−2). All answer forms preserve the second coordinate's negative sign.
- `gradp-robot-gradient` · `options[a,b,c,d], solution` — a yields (2,12). b substitutes coefficients 2 and 6 of the derivative formulas but its text calls them the coefficients of the original squared terms (actually 1 and 3); c drops factor 2 in x and d uses the coordinates directly.
- `gradp-approx` · `options[a,b,c,d], solution` — a sums weighted coordinate slopes. b chooses a largest component instead of a projection, c ignores angle, d confuses distance and change in height. In this worked example the nonzero gradient has direction and length 5.
- `gradp-direction-rate` · `answer, tolerance, common_wrong, solution` — Dot (3,4) with (1,0)=3. common_wrong[0] selects the y-partial 4. Along a coordinate axis the partial itself suffices.
- `gradp-contour` · `options[a,b,c,d], solution` — a gives 0.8×3−0.6×4=0; b gives +5, c −5, d +3. All candidates have unit length.
- `gradp-predict-height` · `answer, tolerance, hints, solution` — The hints compute Δf≈0.03+0.08=.11 and add the base height 4.25, yielding 4.36.
- `gradp-small-step` · `options[a,b,c,d], solution` — a uses 6/2=3. b leaves the vector unnormalized, c scales up twice, d reverses direction under positive normalization. The x-partial itself equals 3.
- `gradp-target-drop` · `answer, tolerance, common_wrong, hints, solution` — −2δ₂=−0.1 means +0.05. common_wrong[0] changes its sign while [1] fails division and gives 0.2. The hints isolate parameter two.
- `gradp-robot-direction` · `answer, tolerance, hints, solution` — At (1,1), gradient (2,6) gives (2,6)·(0.6,0.8)=6, less than √40, the maximum.
- `gradp-steepest-self-explain` · `options[a,b,c,d], solution` — a evaluates 5cosθ at 0°,180°,90°. b ignores angle, c gives impossible unit norms and d ignores magnitudes. All three direction vectors used have norm one.
- `gradp-why-180` · `options[a,b,c,d], solution` — a: the gradient length is positive and the minimum cosine is −1. b confuses a right angle with a reversal, c compares allegedly unequal unit lengths and d assumes universally negative coordinates.
- `gradp-length` · `options[a,b,c,d], solution` — a compares gradient norms 5 and 4. b uses heights 4.25 and 2; c uses just largest partial; d normalizes by the position magnitude. These do not measure steepest slope.
- `gradp-descent-unit` · `options[a,b,c,d], solution` — a gives (−3,−4)/5. b ascends, c is orthogonal and d has length 5 rather than 1. Correctness relies on the unit requirement.
- `gradp-steepest-rate` · `answer, tolerance, common_wrong, solution` — −√(9+16)=−5. common_wrong[0] 5 is the greatest positive slope. The solution preserves the sign.
- `gradp-descent-step` · `answer, tolerance, common_wrong, hints, solution` — The hints give δ=(−.06,−.08), dot −.18−.32=−.5, and f new≈3.75. common_wrong[0] gives only the change, [1] adds its magnitude to the base.
- `gradp-not-at-minimum` · `options[a,b,c,d], solution` — a is parallel to −∇f and the stem asks for direction only. b points to the minimizer but has a different slope ratio, c swaps the components, d ascends. The solution explicitly distinguishes target coordinate and local descent.
- `gradp-robot-descent` · `options[a,b,c,d], solution` — a gives slope −10 in (−.6,−.8); b achieves +10, c −6 and d −9.6. All four proposed slopes match their own directions; only a is most negative.
- `grad-recall-gradient-say` · `rubric[point1,point2], exemplar` — point1 and point2 require the derivative vector and input order. The exemplar matches the first worked surface example's x-then-y coordinates.
- `grad-recall-gradient-contrast` · `options[a,b,c], solution` — c collects the ordered partials; a is one coordinate and b the level. The solution correctly distinguishes the vector from an individual scalar.
- `grad-recall-gradient-formula` · `accept, regex, solution` — With input order x,y the missing second component is ∂f/∂y. Regex covers slash notation, several TeX fractions, subscript notation and words, rejecting x as the second derivative.
- `grad-recall-direction-say` · `rubric[point1,point2], exemplar` — point1 requires a slope along a direction; point2 uses unit length to obtain the rate per distance. Both are demonstrated by the lesson's vector projections and used in its exemplar.
- `grad-recall-direction-contrast` · `options[a,b,c], solution` — b gives ∇f·u. a gives height and c gives maximal uphill slope. If the gradient vanishes c also equals all directional derivatives, but only b is the general operation.
- `grad-recall-direction-formula` · `answer, variables, solution` — Linearity in coordinates gives 0.6a+0.8b. At a=0,b=1 it equals .8, which checks coordinate order.
- `grad-recall-descent-say` · `rubric[point1,point2], exemplar` — point1 identifies the opposite-gradient direction and point2 normalizes it. The stipulated nonzero gradient makes division legitimate. The exemplar gives both steps.
- `grad-recall-descent-contrast` · `options[a,b,c], solution` — a uses orthogonality, b aligns for positive maximal slope and c gives its negative. The nonzero premise distinguishes directions and rates.
- `grad-recall-descent-formula` · `answer, variables, solution` — First coordinate of −g/‖g‖ is −a/√(a²+b²). Discrete sample sets permit a=0 or b=0 individually; the expression grader omits undefined key samples, as required for joint zero outside the prompt domain.

## Author repairs

- `grad-points-uphill-basics.options[c].feedback` now distinguishes a nonzero gradient from a stationary point. At the origin of x²+y² every unit direction has slope zero; at (1,0) slopes along ±x are ±2.
- `gradp-robot-gradient.options[b].text` now identifies 6 as the coefficient in the y-partial. Evaluating 6y at y=2 gives 12.
- `grad-explain.rubric[descent].criterion` now credits an explanation of why the unit dot product is minimized opposite the gradient. Both the exemplar's cosine proof and the Cauchy–Schwarz proof in the independent solution meet that criterion.

Independent recheck of grad-points-uphill-basics and grad-explain. At (1.5,1) for x²+2y² the gradient is (3,4), so the directional derivative is 3u₁+4u₂ for unit u. Cauchy–Schwarz gives the interval [−5,5] with extrema at ±(3/5,4/5). For gradp-robot-gradient, x²+3y² instead has y-partial 6y, equal to 12 at y=2; the revised (2,6) explicitly names the omitted y factor.
