# covariance

This topic enters the five AI courses through a hard prerequisite. [Lesson YAML](../../../content/lessons/covariance.yaml) · [Goodfellow, Bengio and Courville, §3.8](https://www.deeplearningbook.org/contents/prob.html)

| Field occurrence in lesson YAML | Independent check |
|---|---|
| Objective L3, recap L7, L9, opening L10 | For the sampled x values 2,4,6 the variance is (4+0+4)/2=4. A centered data matrix gives each covariance by a column dot product. For unit u the variance of its projection is uᵀΣu. |
| cov-together, TLDR L21, L22, L23, explanation L25, L55, worked L73, figures and accessible descriptions L39 | Signs of the four centered products in the plot are +1,+1,−1,−1. Weighting them .4,.4,.1,.1 gives .6, agreeing with 6.6−2×3. |
| cov-sample, TLDR L105, L106, L107, explanation L109, L132, worked L141, figures and accessible descriptions L118 | For (2,1),(4,5),(6,3), means are 4,3. The shaded rectangle contributes 4 and the points on the axes contribute 0. Dividing by 3−1 gives 2. |
| cov-correlation, TLDR L171, L172, L173, explanation L175, L179, L187, worked L206, figures and accessible descriptions L192 | Sample SDs both equal 2, hence r=2/4=.5. Multiplying one column by 1000 scales both numerator and its SD equally. In the curved example the ±1/3 contributions cancel though Y=X². Cauchy–Schwarz bounds r for positive SDs. |
| cov-matrix, TLDR L236, L237, L238, explanation L240, L251, L257, worked L264 | The centered dot-product matrix divided by 2 is [[4,2],[2,4]]. Summing entries gives 12, also (16+4+4)/2 from the centered sums. Cov(X,Y)=Cov(Y,X) by commutativity. |
| Summary bullet 1, L292 | Signs of the four centered products in the plot are +1,+1,−1,−1. Weighting them .4,.4,.1,.1 gives .6, agreeing with 6.6−2×3. |
| Summary bullet 2, L293 | For (2,1),(4,5),(6,3), means are 4,3. The shaded rectangle contributes 4 and the points on the axes contribute 0. Dividing by 3−1 gives 2. |
| Summary bullet 3, L294 | Sample SDs both equal 2, hence r=2/4=.5. Multiplying one column by 1000 scales both numerator and its SD equally. In the curved example the ±1/3 contributions cancel though Y=X². Cauchy–Schwarz bounds r for positive SDs. |
| Summary bullet 4, L295 | The centered dot-product matrix divided by 2 is [[4,2],[2,4]]. Summing entries gives 12, also (16+4+4)/2 from the centered sums. Cov(X,Y)=Cov(Y,X) by commutativity. |

Every SVG was rendered. The figure rows above identify the depicted quantities, plotted coordinates or transformations checked against the accessible descriptions.

## Opening and recap checks

- Opening L13. The mass on positive centered products is .8 versus .2 on negative products of equal magnitude, so the expectation is .6.
- Opening L15. For a centered data matrix Z, ZᵀZ/(n−1) stores its pairwise sample covariances. Dividing each entry by its two positive standard deviations yields the correlation matrix.
- Recap L7. For 2,4,6 sample mean is 4, squared centered sum 8 and sample variance 4. Its SD is 2.
- Recap L9. For centered Z the ij entry of ZᵀZ is the dot product of original columns i and j, making the result symmetric.
