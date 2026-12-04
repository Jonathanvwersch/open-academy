# Answer-field review for chain-rule

The field paths below are relative to each exercise ID in `content/exercises/chain-rule.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](chain-rule-blind.md).

- `lab-gc-inner-factor` · `answer, tolerance, hints, solution` — Inner y-partial is 2, outer power derivative 4u³, and u=1. The hint correctly points to the missing inner factor; exact product is 8.
- `cr-rates-multiply-basics` · `options[a,b,c,d], solution` — b gives 3×2=6. a adds to 5, c divides to 1.5, d keeps only second factor. Each step scales the prior step.
- `cr-nested-formulas-basics` · `options[a,b,c,d], solution` — a composes rates f′(g(x))g′(x). b drops the inner rate, c adds instead of multiplying and d evaluates f′ at the wrong argument.
- `cr-two-routes-basics` · `options[a,b,c,d], solution` — b sums aligned products. a omits v, c multiplies the routes together, d fails to pair rates. A path can have zero instantaneous contribution even if a dependency exists; a.feedback should say it may contribute.
- `cr-check-1` · `answer, variables, common_wrong, hints, solution` — 3(2x−5)²×2=6(2x−5)². common_wrong[0] omits inner factor given by differentiating the hinted bracket.
- `dx-math-5` · `answer, variables, common_wrong, solution` — The inner slope is 2x, outer slope exp(x²). common_wrong[0] omits 2x and [1] plugs the inner derivative into the exponential.
- `cr-exp` · `answer, variables, hints, solution` — Set u=−x²/2 as hinted, giving u′=−x. exp(u)u′ gives the keyed expression, including a zero slope at x=0.
- `cr-sigmoid` · `answer, tolerance, common_wrong, hints, solution` — Score 0 has outer slope 0.25, and weight slope x=4, hence product 1. common_wrong[0] returns only 0.25. Hints give these two factors.
- `cr-two-paths` · `answer, variables, hints, solution` — Direct substitution gives L=2x+2x³, derivative 2+6x². Hinted two-path method sums 2(1+x²) and 4x².
- `cr-explain` · `rubric[r1,r2,r3], exemplar` — r1 multiplies throughput by marginal output size, r2 adds two cost derivatives, optional r3 highlights unit cancellation. The lesson's sequential rates and parallel route contributions establish both operations; the exemplar transposes each to the named units.
- `crp-why-multiply` · `options[a,b,c,d], solution` — a: km/hour×L/km×pounds/L gives pounds/hour. b's larger-product claim fails at 1.5×0.08=0.12<1.58. c wrongly requires identical units; d adds quantities with incompatible units. At 50 km/h cost rate is 6.
- `crp-total-rate` · `answer, tolerance, common_wrong, hints, solution` — 5×4=20. common_wrong[0] 9 adds the successive rates; the hint explicitly says to multiply.
- `crp-rate-product` · `answer_expr, params, tolerance, common_wrong, hints, solution` — At seed 1 the intermediate rate is 4 L/h and cost 6 pounds/h. common_wrong[0] adds values with incompatible units and [1] omits monetary conversion. The rounded key is exact on the given decimal parameter grid.
- `crp-three-steps` · `answer, tolerance, common_wrong, hints, solution` — 3 files/s×0.2 input MB/file×0.5 output MB/input MB=0.3 output MB/s. common_wrong[0] adds the numbers for 3.7 and [1] stops at 0.6 input MB/s.
- `crp-why-inner-factor` · `options[a,b,c,d], solution` — a: du/dx=2 multiplying 3u²=27 at u=3. b incorrectly derives factor 2 from the cube, c uses x's current value and d attributes it to the constant shift.
- `crp-diff-cube` · `answer, variables, common_wrong, hints, solution` — u=4x+1 gives u′=4 and y′=3u²×4=12u². common_wrong[0] keeps only the outer rate.
- `crp-nested-slope` · `answer_expr, params, tolerance, common_wrong, hints, solution` — At x=2 the inner value is 7 and slope is 3, giving 42. common_wrong[0] leaves off the 3 for 14 and [1] leaves out u for 6. Parameter ranges keep inner value and inner slope positive.
- `crp-diff-log` · `answer, variables, common_wrong, hints, solution` — Because x²+1≥1, log is defined. Its derivative 2x/(x²+1) uses 1/(inner value) and inner slope. common_wrong[0] lacks 2x, [1] inverts the slope instead.
- `crp-root-slope` · `answer, tolerance, common_wrong, hints, solution` — At x=4, inner value 25 and inner slope 8. Root slope 0.1 gives 0.8. common_wrong[0,1] report these two factors separately. Both hints select the correct point.
- `crp-why-both-routes` · `options[a,b,c,d], solution` — a includes v's contribution; b calls it a repeat, c chooses paths by variable magnitude, d averages. The displayed contributions 28 and 12 add to 40.
- `crp-sum-routes` · `answer, tolerance, common_wrong, hints, solution` — 3×2+5×4=26. common_wrong[0] reports only 6, [1] reports 6×20=120 and [2] adds component rates to get 14. The hint pairs each rate properly.
- `crp-routes-expression` · `answer_expr, params, tolerance, common_wrong, hints, solution` — Direct substitution yields 3x(x+1), slope 6x+3=15 at x=2. Chain calculation splits it into 9 and 6. common_wrong[0,1] are just those individual routes.
- `crp-robot-heat` · `answer, tolerance, common_wrong, hints, solution` — Substitution T=6q−8q=−2q gives slope −2. common_wrong[0,1] leave only 6 or −8; the hints identify each route. For positive q the stated runtime itself is negative, so the physical scenario needs an intercept or a runtime-change interpretation.
- `cr-recall-rates-say` · `rubric[point1,point2], exemplar` — point1 multiplies rates, point2 explains how the first change is scaled by the next. The first worked sequential cost calculation and the exemplar teach both.
- `cr-recall-rates-contrast` · `options[a,b,c], solution` — c uses successive multiplication. a combines parallel contributions; b applies an inverse scaling instead. Units provide an independent check.
- `cr-recall-rates-formula` · `answer, variables, solution` — dy/dx=b*a, equivalent to a*b. At a=−2,b=3 the slope is −6.
- `cr-recall-nested-say` · `rubric[point1,point2], exemplar` — point1 places g(x) inside f′ and point2 multiplies g′(x). The worked outer cube and inner linear function supply the two roles in the exemplar.
- `cr-recall-nested-contrast` · `options[a,b,c], solution` — b is the value received by f. a is the multiplier g′(x); c bypasses the inner function.
- `cr-recall-nested-formula` · `answer, variables, solution` — The outer cube derivative gives 3(4x−1)²; inner derivative 4 gives 12(4x−1)². Both answer and solution use the shifted inner value.
- `cr-recall-routes-say` · `rubric[point1,point2], exemplar` — point1 multiplies within each path and point2 sums the resulting first-order effects. The two-branch lesson example demonstrates both and the exemplar includes both.
- `cr-recall-routes-contrast` · `options[a,b,c], solution` — a combines signed effects. b multiplies instead of summing and c drops a smaller contribution. Opposing rates 6 and −8 give −2, not −48 or −8.
- `cr-recall-routes-formula` · `answer, variables, solution` — The two branch products are a*b and c*d; signs are preserved before addition. The worked 3×2+5×4=26 checks the key.
- `cr-review-zero-route` · `options[a,b,c], solution` — c follows because only the v path has both factors nonzero. a zeros the whole sum; b overlooks the zero inner factor. b text says “includes both routes”, potentially defensible as a statement about the formal sum including its zero term; specify nonzero contributions.
- `chain-rule-review-second-route` · `options[a,b,c], solution` — a: ua+vb. b groups the two top slopes together and the two bottom slopes together; c expands to ua+ub+va+vb, adding contributions for nonexistent cross paths.

## Author repairs

- `cr-two-routes-basics.options[a].feedback` now allows a route with zero first-order contribution.
- `crp-robot-heat.prompt` now uses T=30+3P−0.4s on 0<q<10. Substitution gives 30−2q milliseconds, strictly positive, with derivative −2 as before. At q=4 and 5 the predictions are 22 and 20 milliseconds.
- `cr-review-zero-route.options[b].text` now claims both contributions are nonzero, which the zero inner rate directly disproves.

Independent recheck. For cr-two-routes-basics take f=u+v, u=x and v=x². The second contribution is zero at x=0 but nonzero at x=1, consistent with “can also contribute.” In crp-robot-heat substitution gives T=30−2q, positive throughout 0<q<10, with slope −2. In cr-review-zero-route the contribution through u is fᵤu′=0 even when fᵤ≠0; the nonzero v factors give a nonzero product. The revised b is unambiguously false.
