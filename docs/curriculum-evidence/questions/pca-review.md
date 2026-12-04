# Answer-field review for pca

The field paths below are relative to each exercise ID in `content/exercises/pca.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](pca-blind.md).

- `pca-centre-covariance-basics` · `options[a,b,c,d], solution` — Paired products divided by n−1 distinguish sample covariance from sum of centered columns, marginal variances and counts. Corrected average wording in feedback a and d to preserve the divisor.
- `pcap-centre-self-explain` · `options[a,b,c], solution` — Worked rows give products 50,22,0,50,22; total 144/4=36. Adding constants to raw features leaves centered products unchanged.
- `pcap-centre-row` · `answer, tolerance, common_wrong, solution` — Mean of 3,4,7,10 is 6; 10−6=4. Corrected diagnostic calling 7 the middle value; the median is 5.5.
- `pcap-cov-sign` · `options[a,b,c,d], solution` — Products −6,0,−6 yield −6 after dividing by 2. Population divisor gives −4, losing signs gives positive, and zero column sums do not zero the cross-products.
- `pcap-cov-entry-template` · `params, answer_expr, tolerance, common_wrong, solution` — Opposite extremes create products pq,0,pq. Sum 2pq divided by 2 is pq for every positive generated p,q; raw sum and population divisor are distinct.
- `pcap-cov-code-complete` · `accept, solution` — Parenthesized sample divisor gives the required 208/4,144/4,292/4. Omitted parentheses would alter Python evaluation.
- `pcap-cov-from-columns` · `answer, tolerance, common_wrong, solution` — Blind scratch began with 8/3, then corrected to 3 before opening the key. Products 2,1,2,4 sum to 9; raw pairing gives 209/3 and population divisor 2.25.
- `pcap-cov-latency` · `options[a,b,c,d], solution` — Diagonal 9,16 are variances; symmetric off-diagonal 6 means positive aggregate centered products.
- `pca-first-component-basics` · `options[a,b,c,d], solution` — Unit direction maximizes uᵀSu. Largest centered feature mean, least projected variance and a farthest individual row do not characterize PC1.
- `pcap-first-self-explain` · `options[a,b,c], solution` — Unit eigenbasis expresses the Rayleigh quotient as weighted mean of 100 and 25 with nonnegative weights summing to one. Unbounded input scaling would invalidate comparing unrestricted output lengths.
- `pcap-score-compute` · `answer, tolerance, common_wrong, solution` — 4−6=−2. Reversing the second sign gives 10 and halving gives −1.
- `pcap-variance-along-axis` · `answer, tolerance, common_wrong, solution` — 3.6+3.84+3.84=11.28. Counting only one off-diagonal gives 9.36; trace 16 ignores direction.
- `pcap-check-eigen` · `options[a,b,c,d], solution` — Candidate matrix products (12,6),(1,−2),(5,2),(7,4) show first two eigenvectors with eigenvalues 6 and 1 and last two not eigenvectors.
- `pcap-second-component` · `options[a,b,c,d], solution` — Dot products with first component: 0,.96,−1,.6. Only the perpendicular unit direction qualifies.
- `pcap-sign-flip` · `options[a,b,c,d], solution` — Changing v to −v negates linear scores without changing variance or the eigenspace.
- `pcap-embedding-direction` · `answer, tolerance, common_wrong, solution` — Covariance eigenvalues 4,7,3 on the specified directions. Largest diagonal variance 5 misses projection combining two features.
- `pca-project-reconstruct-basics` · `options[a,b,c,d], solution` — Projection scores use a centered row. First features, table-wide eigenvalues and raw projections each describe a different quantity.
- `pcap-project-self-explain` · `options[a,b,c], solution` — (24,32) is mean plus centered projection (−6,−8); translating cannot normalize the already-unit direction and mean is not PC2.
- `pcap-score-new-user` · `answer, tolerance, common_wrong, solution` — Centered (6,8) dot (.6,.8)=10. Raw score 60 and unweighted centered sum 14 are distinct.
- `pcap-rebuild-row` · `options[a,b,c,d], solution` — Adding scaled PC (4,3) to mean gives (54,23); alternatives respectively omit the mean, score factor, or component direction.
- `pcap-recon-error-template` · `params, answer_expr, tolerance, common_wrong, solution` — Across the four ordered disjoint parameter ranges, the dropped pair c,d gives c+d after n−1 normalization. Neither the kept sum nor last eigenvalue suffices.
- `pcap-project-code-read` · `accept, regex, solution` — Computing dots for (5,0),(0,10) yields [4.0, 6.0]. Regex allows equivalent zero decimals and whitespace without reversing order.
- `pcap-new-example-bug` · `fix_options, solution` — buggy_line 4 copies raw features. fix_options[a–d]: fitted per-feature means yield 10, averaging across features changes origin incorrectly, halving the dot gives 30, and changing PC misidentifies the quantity.
- `pcap-embedding-storage` · `answer, tolerance, common_wrong, solution` — 50,000 scores +39,200 loadings+784 means=89,984. Wrong totals omit components and/or means or count uncompressed storage.
- `pca-choose-k-basics` · `options[a,b,c,d], solution` — Eigenvalue divided by total variance is dimensionless; neither max eigenvalue, feature count nor n is the denominator.
- `pcap-choose-self-explain` · `options[a,b,c], solution` — Orthogonal invariance of squared norms yields trace S=sum λ_i=125, even when individual diagonal entries 52,73 differ from eigenvalues 100,25.
- `pcap-pve-compute` · `answer, tolerance, common_wrong, solution` — 6/10=.6. Eigenvalue alone 6 and cumulative two-component share .9 explain the diagnostics.
- `pcap-cumulative-template` · `params, answer_expr, tolerance, common_wrong, solution` — Ordered grid always keeps a,b. round(100×(a+b)/trace)/100 reports hundredths. Distractors represent first component alone and residual variance divided by total.
- `pcap-scree-elbow` · `answer, tolerance, common_wrong, solution` — Under the stated before-flattening convention, first two account for .80. Third share .08 begins the shallow tail.
- `pcap-total-from-diagonal` · `answer, tolerance, common_wrong, solution` — Characteristic roots 6 and 1 give 6/7→.86. First raw feature share 5/7 and denominator 8 each miss.
- `pcap-standardise-units` · `options[a,b,c,d], solution` — Bound |cov|≤100 versus a diagonal difference near 250,000 guarantees PC1 nearly follows response time. Revised solution to make standardization contingent on the intended scale weighting.
- `pcap-embedding-pve` · `answer, tolerance, common_wrong, solution` — Total retained 60 leaves 20/80 of the variance discarded, but requested absolute discarded variance is 20, not 0.25.
- `pcap-pve-code-read` · `accept, solution` — Code reaches threshold at k=2 (17/20=.85) after 12/20=.6. Output matches the space-separated stored string.
- `pcap-standardise-code` · `accept, solution` — Mean 4 and sample SD 2 produce −1,0,1 from (x−m)/s. All literal variants preserve the formula.
- `pca-explain-pipeline` · `exemplar, rubric[r1,r2,r3]` — Removed unasked-for optional criteria r4/r5. Widened r3 to credit a defensible reconstruction/validation criterion. Exemplar covers r1 projection, r2 eigenvector/Rayleigh quotient and r3 retention by explained variance.
- `pca-recall-centre-covariance-say` · `rubric[meaning,entries], exemplar` — CᵀC/(n−1) yields diagonal variance and signed off-diagonal covariation. Both elements required by rubric appear in exemplar.
- `pca-recall-centre-covariance-contrast` · `options[a,b,c,d], solution` — Two columns require paired products. Corrected variance distractor feedback to specify n−1 sample divisor; neither an individual score nor a feature mean matches.
- `pca-recall-centre-covariance-formula` · `answer, variables, common_wrong, solution` — P/(n−1) uses n≥2. P/n is only coincidentally equal when P=0 and not an identity.
- `pca-recall-first-component-say` · `rubric[meaning,rule], exemplar` — Maximized projected variance is achieved by a unit eigenvector at the largest eigenvalue; exemplar covers mean centering, maximizing and eigenvalue interpretation.
- `pca-recall-first-component-contrast` · `options[a,b,c,d], solution` — Largest eigenvalue selects a direction independently of centered means or proximity of eigenvalue to 1. Minimum selects least spread.
- `pca-recall-first-component-formula` · `answer, variables, common_wrong, solution` — Expanding [a,b]S[a,b]ᵀ gives both off-diagonal abq terms; single covariance term fails generally.
- `pca-recall-project-reconstruct-say` · `rubric[rule,error], exemplar` — Compress to k centered projections, expand as mean plus weighted directions, and divide reconstruction SSE by n−1 for discarded sum. Both criteria are present.
- `pca-recall-project-reconstruct-contrast` · `options[a,b,c,d], solution` — Dropped eigendirections contribute all the residual variance. Kept eigenvalues, largest eigenvalue and a variance fraction are distinct.
- `pca-recall-project-reconstruct-formula` · `answer, variables, common_wrong, solution` — First reconstructed coordinate is m1+za. Multiplication alone is centered projection.
- `pca-recall-choose-k-say` · `rubric[meaning,rule], exemplar` — λm/trace gives a component share; choosing leading PCs by cumulative threshold or elbow is consistent with both rubric and exemplar.
- `pca-recall-choose-k-contrast` · `options[a,b,c,d], solution` — PVE is dimensionless. Corrected option c feedback to distinguish SSE divided by n−1 from an average per example. Scores and feature covariance are separate quantities.
- `pca-recall-choose-k-formula` · `answer, variables, common_wrong, solution` — a≥b≥c>0 ensures a is first and denominator nonzero. a/b compares only two eigenvalues.
- `pcap-review-no-labels` · `options[a,b,c,d], solution` — Qualified the variance-optimality claim as comparison of 10-dimensional subspaces. Without orthogonality, e.g. ten copies of PC1, summing score variances double counts. Labels/preferences and nonlinear interpolation are absent.
- `pcap-review-pve-meaning` · `options[a,b,c,d], solution` — .6 is a variance ratio. It says neither how many features enter nor how many observations reconstruct exactly; raw λ1=.6×trace.
- `pcap-review-recon-error` · `answer, tolerance, common_wrong, solution` — Only discarded variance 2 contributes to SSE/(n−1); 13 is retained, 15 total and .133 is a fraction.
- `pcap-review-score` · `answer, tolerance, common_wrong, solution` — (5,5) dot (.8,.6)=7. Raw calculation 12.2 and unweighted centered sum 10 match diagnostics.
- `pcap-review-score-code` · `accept, regex, solution` — Python rounds 7 to 7.0. Anchored regex permits numerically identical integer/zero-decimal displays.
- `pcap-review-pve-code` · `accept, solution` — Positive sum of λ ensures defined division. All accept variants compute sum 10, giving [0.6,0.3,0.1].

Independent correction checks. The sample covariance divides the sum of paired centered products by n−1, and sample variance is the same expression with a feature paired with itself. The four search counts sum to 24, so the centered value is 10−6=4. PCA for a centered matrix X and sample covariance XᵀX/(n−1) has squared reconstruction residual sum equal to (n−1) times the sum of dropped eigenvalues; a fraction of explained variance is dimensionless. Criteria for component count can use a reconstruction target, variance fraction or independent task validation. For the server example, |cov|≤√(250000×0.04)=100 while the diagonal gap is 249999.96, so the leading axis lies very close to response time even at maximum possible correlation. Dividing each feature by its nonzero sample SD yields unit sample variance. For the songs task the leading 10-dimensional subspace maximizes sample variance without needing labels.
