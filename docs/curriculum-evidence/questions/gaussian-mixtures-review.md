# Answer-field review for gaussian-mixtures

The field paths below are relative to each exercise ID in `content/exercises/gaussian-mixtures.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](gaussian-mixtures-blind.md).

- `gmm-density-basics` · `solution, options[a,b,c]` — Weight is prior frequency of choosing a latent component. Unweighted peak depends on spread and a continuous distribution assigns zero mass to its centre.
- `gmm-density-why` · `solution, options[a,b,c]` — At equal height h the contributions .25h and .75h sum to h. Taking maximum or assuming equal weights gives no such derivation.
- `gmm-density-template` · `solution, answer_expr, tolerance, params` — For every allowed a,b, .3×a/100+.7×b/100=(3a+7b)/1000 exactly, so no intermediate rounding is needed.
- `gmm-density-peak` · `solution, answer, tolerance` — At score 0 the two unit-SD heights are φ(0) and φ(2). .25φ(0)+.75φ(2)≈.140229 rounds to .140.
- `gmm-density-area` · `solution, options[a,b,c]` — Integrating πφ gives π. Density peaks and SDs are not component areas.
- `gmm-density-code` · `solution, accept` — Both multiplication orders and parentheses give the same per-component contribution.
- `gmm-resp-basics` · `solution, options[a,b,c]` — The posterior conditions on the observed point; marginal component weight and likelihood alone are missing the Bayesian update.
- `gmm-resp-why` · `solution, options[a,b,c]` — A common normalization preserves ordering of weighted heights. Equal contributions tie and larger likelihood alone can lose after weighting.
- `gmm-resp-template` · `solution, answer_expr, params, tolerance` — Posterior (a/4)/(a/4+3b/4)=a/(a+3b), well-defined on the positive 4×3 grid and rounded at end.
- `gmm-resp-rare` · `solution, answer, tolerance` — Weighted heights .027 and .009 give 3/4 rare-component posterior despite prior .1.
- `gmm-resp-hard` · `solution, options[a,b,c]` — Distances 3 and 1 select group 2 under k-means; keeping both model probabilities differentiates soft assignment from MAP.
- `gmm-resp-code` · `solution, answer, tolerance` — Index 1 selects the second value .25, and total .50 gives .5.
- `gmm-fit-basics` · `solution, options[a,b,c]` — M-step treats posterior memberships as fixed and uses them to fit means and mixture weights, among other parameters.
- `gmm-fit-why` · `solution, options[a,b,c]` — Effective count is sum of both responsibility shares. Both observations contribute with positive weights despite normalization equalling one.
- `gmm-fit-template` · `solution, answer_expr, params, tolerance` — Weighted score b×a/8 divided by (6+a)/8 simplifies to ba/(6+a), then round to thousandths for all six parameter pairs.
- `gmm-fit-var` · `solution, answer, tolerance` — Use updated mean 5: (.25×9+.75×1)/1=3. Old mean 4 would give 4.
- `gmm-fit-count` · `solution, answer, tolerance` — Responsibility sum .9 divided by 3 gives .3.
- `gmm-fit-equal` · `solution, answer, tolerance` — Identical positive weights cancel to ordinary mean 4 for both fits.
- `gmm-fit-code` · `solution, accept` — The accumulator is already weighted squared deviation about the updated mean, so dividing by positive effective count gives variance. The zero guard explicitly handles collapse.
- `gmm-cycle-basics` · `solution, options[a,b,c]` — New parameters define new weighted densities. Old responsibilities and initial settings describe prior stages.
- `gmm-cycle-why` · `solution, options[a,b,c]` — Independent observations multiply density contributions; logs add once per observation, not per component or distinct height.
- `gmm-cycle-template` · `solution, answer_expr, tolerance, params` — Across all grid assignments gain equals [−1−b]−[−a−2]=a+1−b.
- `gmm-cycle-log` · `solution, answer, tolerance` — log(e^−2)+log(e^−4)=−6.
- `gmm-cycle-collapse` · `solution, options[a,b,c]` — Shrinking positive-weight σ near zero makes its density at its mean diverge while the other component can keep all other densities bounded away from zero. Total curve area remains one.
- `gmm-cycle-code` · `solution, answer, tolerance` — After sum −7 minus before sum −9 yields 2.
- `gmm-review-duplicates` · `solution, options[a,b,c]` — Coincident component densities share a factor; their weighted sum depends only on total weight. Individual weighted heights and posteriors can change.
- `gmm-review-restart` · `solution, options[a,b,c]` — Comparing final training likelihoods ranks only these fits. A tiny local improvement neither certifies global optimality nor indicates hard assignments.
- `gmm-review-split` · `solution, answer, tolerance` — Disjoint component posterior summed over c1,c3 = .16/.24=2/3, rounded to .667.
- `gmm-review-centre` · `solution, answer, tolerance` — Weighted centre .25×2+.5×8+.25×10=7; increment relative to 4 is 3.
- `gmm-review-weight-code` · `solution, answer, tolerance` — 2.5 effective observations divided by four yields .625.
- `gmm-review-normalize-code` · `solution, accept` — All literal variants sum parts, whose entries already incorporate priors. Extra multiplication would count the weights twice.
- `gmm-density-say` · `solution, rubric[point-1,point-2], exemplar` — Each required criterion appears in exemplar and solution: pointwise weighted density sum and nonnegative weights summing to one.
- `gmm-density-contrast` · `solution, options[a,b,c]` — Sum of weighted heights is a density. The largest term alone omits others and division by total gives posterior probability.
- `gmm-density-formula` · `solution, answer, variables` — w and 1−w are complementary mixing coefficients, so endpoint weights give b and a respectively.
- `gmm-resp-say` · `solution, rubric[point-1,point-2], exemplar` — Exemplar and solution give conditional component membership and the normalized weighted height formula.
- `gmm-resp-contrast` · `solution, options[a,b,c]` — Responsibility is sample-specific, whereas mixture weight is a prior and count is summed across observations.
- `gmm-resp-formula` · `solution, answer, variables` — b/(a+b). Changed independent grading ranges to exclude the jointly zero point prohibited by the prompt; b=0 still exercises a zero posterior.
- `gmm-fit-say` · `solution, rubric[point-1,point-2], exemplar` — Required fixed responsibilities plus weights, means and variances as requested. Removed unasked-for terminology requirement about the expected complete-data objective; exemplar and solution retain it.
- `gmm-fit-contrast` · `solution, options[a,b,c]` — Sum of responsibilities is effective count, before dividing by N for mixture weight. Variance also needs squared deviations.
- `gmm-fit-formula` · `solution, answer, variables` — Weighted mean (ax+by)/(a+b) recovers x when b=0. Matched grading domain to the prompt by ensuring positive effective count for all sampled pairs.
- `gmm-cycle-say` · `solution, rubric[point-1,point-2], exemplar` — E-step gets parameters to compute responsibilities; M-step gets those fixed responsibilities to update parameters. Exemplar and solution cover both handoffs.
- `gmm-cycle-contrast` · `solution, options[a,b,c]` — Dataset log likelihood sums every observation. Effective counts sum to fixed N; a single observation omits part of the criterion.
- `gmm-cycle-formula` · `solution, answer, variables` — Logs add under independence, including positive logs when a density exceeds 1. p,q are strictly positive throughout.
- `gmm-final` · `solution, rubric[point-1,point-2,point-3], exemplar` — All three requested pieces appear in exemplar/solution: sum weighted heights, normalize component contributions per observation, refit all parameters with fractional counts. The lesson-final question receives the full learner-visible lesson context.

Independent correction check of gmm-resp-formula and gmm-fit-formula. The variable boxes now require a≥0.001 and b≥0, guaranteeing positive a+b throughout both grading domains. At b=0 the second responsibility is 0 and the two-point weighted mean is x. With a=0.2,b=0.8 the formula weights y four times as much as x. In the M-step the fixed responsibilities determine mixture weights, means and variances, matching the revised gmm-fit-say second criterion.
