# Answer-field review for feature-engineering

The field paths below are relative to each exercise ID in `content/exercises/feature-engineering.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](feature-engineering-blind.md).

- `fe-scale-basics` · `solution, options[a,b,c]` — The signed z-score is distance from the training mean divided by spread. The mean is the origin of the new coordinate system; raw zero and units of means are both incorrect.
- `fe-scale-explain-example` · `solution, options[a,b,c]` — Subtracting sets training mean to zero; division expresses deviations in units of the chosen spread. Dividing by the mean would be a different normalization.
- `fe-scale-new-count` · `solution, params, answer_expr, tolerance` — Across 4×3 parameter pairs z=(x−m)/4. Both parameter grids have spacing four, giving exact integers, including seed value 10.
- `fe-scale-read-python` · `solution, answer, tolerance` — The Python call evaluates (16−28)/6 to −2.0. Numeric scoring accepts the equivalent integer −2.
- `fe-scale-batch-trap` · `solution, options[a,b,c]` — For a fixed fitted model zero and one unit keep their original training meanings. The new mean differs by stipulation; a different mean alone need not imply a different spread. Corrected c feedback to qualify that case.
- `fe-scale-weight-update` · `solution, answer, tolerance` — Standardized input 2 and residual 1 give weight slope 4, hence 2−0.1×4=1.6.
- `fe-label-basics` · `solution, options[a,b,c]` — Full one-hot activates a single language-specific position. Accumulating earlier indicators encodes order, and using a single scalar assigns numerical spacing.
- `fe-label-explain-example` · `solution, options[a,b,c]` — Multiplying the non-French weights by zero explains their absence. The common bias remains and proximity to a weight average plays no role.
- `fe-label-read-python` · `solution, accept, regex` — The three booleans in the list comprehension are True, False, False, so int gives [1,0,0]. The regex requires two commas and matching square brackets with optional whitespace.
- `fe-label-code-trap` · `solution, options[a,b,c]` — At codes 1,2,3 the predictions are c+w,c+2w,c+3w. The middle is the average, changes are equal and the first contains w.
- `fe-label-predict` · `solution, answer, tolerance` — The Dutch and Polish weights are inactive; the Swedish prediction is 12+7=19.
- `fe-label-change-reference` · `solution, answer, tolerance` — New Dutch-reference bias 11; Polish previously predicted 17, so its new adjustment is 6.
- `fe-poly-basics` · `solution, options[a,b,c]` — At fixed coefficients, shifts and multiples of x have constant first differences; the square's first difference is 2x+1.
- `fe-poly-explain-example` · `solution, options[a,b,c]` — (x+1)m−xm=m independent of the starting word count. In contrast, increasing m instead would add x.
- `fe-poly-predict` · `solution, params, answer_expr, tolerance` — For x=2…5 compute 2x²+3, yielding 11,21,35,53. Seed 1 gives 35.
- `fe-poly-read-python` · `solution, answer, tolerance` — Python exponentiation yields 16, the cross product yields 12, and adding 5 gives 33.
- `fe-poly-interaction-trap` · `solution, options[a,b,c]` — With input count held fixed, the output difference of the product equals the input count. The other choices have output differences 0 and 1.
- `fe-poly-effect` · `solution, answer, tolerance` — At fixed reply length 4, the linear coefficient in input count is 2+3×4=14.
- `fe-scale-meaning-review` · `solution, options[a,b,c]` — For positive training standard deviation s, z=−2 means x=m−2s. It is neither above the mean nor necessarily two raw words below it.
- `fe-label-bias-review` · `solution, options[a,b,c]` — For reference r set b′=b+wᵣ, w′ⱼ=wⱼ−wᵣ. The old bias need not equal its reference prediction, and the retained indicators are all zero for r.
- `fe-scale-rows-review` · `solution, answer, tolerance` — Training mean 80, population variance 400, spread 20, z=10/20=0.5.
- `fe-poly-square-review` · `solution, answer, tolerance` — Compute bias plus raw and squared contributions: 5+6+36=47.
- `fe-scale-constant-review` · `solution, options[a,b,c]` — A column equal to 3 on every training row has zero standard deviation. Replacing its contribution 3w by an intercept adjustment preserves training predictions. Dividing all entries by n leaves constant values.
- `fe-poly-range-review` · `solution, options[a,b,c]` — Comparing errors on the same held-out longer questions tests the requested out-of-range behavior. Both short sets leave that range untested. The solution scopes its conclusion to the measured questions.
- `fe-scale-recall-definition` · `solution, exemplar, rubric[center,scale]` — Center and scale criteria both require training-column statistics. Positive standard deviation keeps the division defined; both exemplar and solution respect the order of operations.
- `fe-scale-recall-contrast` · `solution, options[a,b,c]` — z=(x−m)/s maps m to zero and m+s to one. Neither squaring nor category indicators implement this centered scale.
- `fe-scale-recall-formula` · `solution, answer, variables` — (x−m)/s agrees algebraically. Sampling ranges use s≥1; e.g., x=20,m=30,s=5 gives −2, distinguishing reversed subtraction.
- `fe-label-recall-definition` · `solution, exemplar, rubric[positions,entries]` — The two rubric criteria and exemplar require a fixed column per category and exactly one active entry for each single-category observation.
- `fe-label-recall-contrast` · `solution, options[a,b,c]` — a satisfies both separate contributions and the absence of numeric ordering. Centering and scaling preserve the coded order. A quadratic can interpolate arbitrary values at three codes but still uses ordered codes. Revised c feedback explains the actual distinction.
- `fe-label-recall-encoding` · `solution, options[a,b,c]` — The text row reads b+w_text, with w_image multiplied by zero. This neither replaces the intercept nor computes a spread.
- `fe-poly-recall-definition` · `solution, exemplar, rubric[products,prediction]` — Both required criteria and exemplar distinguish constructing powers/products of inputs from combining them linearly in the coefficients.
- `fe-poly-recall-contrast` · `solution, options[a,b,c]` — Only the cross term xu gives a per-word change that varies with the message count u. A square varies with the current word count; standardization gives a fixed increment.
- `fe-poly-recall-formula` · `solution, answer, variables` — The interaction feature is xu and its weighted contribution is wxu. Setting b=1,w=3,x=2,u=4 yields 25. Variables include zero to exercise the intercept-only case.
- `fe-explain-transformations` · `solution, exemplar, rubric[standardize,encode,curve]` — The three criteria and exemplar match the requested training standardization, full indicator assignment and a nonlinear word-count feature. A square is one specific valid choice for curvature.
- `feature-engineering-review-category-scale` · `options[a,b,c], solution` — Centering and rescaling the codes preserve equal adjacent output changes. Independent indicators support unrelated color contributions, as the solution states.

Independent recheck. For fe-scale-batch-trap take samples (0,2) and (10,12); the means differ by 10, but both population standard deviations are 1. A change in spread is correctly conditional in the revised feedback. For fe-label-recall-contrast, coding categories as −1,0,1 and squaring maps their effects to 1,0,1. The quadratic is flexible enough to fit three values, while the inputs still have an imposed numerical order.
