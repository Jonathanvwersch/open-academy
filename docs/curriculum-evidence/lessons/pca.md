# Pca

[James et al., ch. 12, PCA, variance explained, clustering objective and algorithm](https://hastie.su.domains/ISLR2/Slides/Ch12_Unsupervised_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| pca-centre-covariance — tldr L21, explain L25, Centring the data L26, Covariance L34, The covariance matrix L42, worked L49, Python L71 | The sample means are 30 and 40. The sample covariance computed using 4 degrees of freedom is [[52,36],[36,73]], matching the code. |
| pca-first-component — tldr L95, explain L99, Scores along a direction L100, The first principal component L113, figure/accessible description L128, worked L150 | Multiplying covariance by (.6,.8) gives (60,80), so this eigenvalue is 100. The orthogonal direction has eigenvalue 25 by the trace. Projected sample variance is 100. |
| pca-project-reconstruct — tldr L182, explain L186, Keeping the first few directions L187, Rebuilding an example L195, figure/accessible description L208, worked L231, Python L250 | The first centered example (−10,−5) has score −10. Reconstructing with one component gives (24,32), residual (−4,3) of length five, perpendicular to (.6,.8). Code agrees. |
| pca-choose-k — tldr L273, explain L278, Proportion of variance explained L279, Choosing $k$ L288, figure/accessible description L293, Limitations L319, worked L324, Python L337 | PVE values .8 and .2 sum to one, matching code. Converting only one feature to seconds multiplies its variance by 3600 and its covariance by 60, changing covariance PCA. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L358 | pca-centre-covariance | Dividing centered cross-products by n−1 gives the illustrated sample covariance matrix. A diagonal entry is the corresponding sample variance. |
| Bullet 2, L359 | pca-first-component | The variance of scores Cu equals uᵀSu. Its unit-vector maximum is the largest eigenvalue, 100 in the example. |
| Bullet 3, L360 | pca-project-reconstruct | Orthogonal decomposition splits squared residual into discarded-component scores squared. Their sample variances add to the discarded eigenvalues. |
| Bullet 4, L361 | pca-choose-k | The example gives 100/(100+25)=.8. Feature rescaling changes covariance PCA and may alter the component choice. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/pca.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. On centered data projected onto a unit vector u, variance is uᵀΣu. Its maximum is the leading covariance eigenvalue. Orthogonal subsequent axes capture remaining variance.

- Opening L13 (“Principal component analysis, or PCA, finds new…”) → pca-centre-covariance, L28 (“PCA works on a data table with n rows and p columns. Each row is…”).
- Opening L15 (“Data tables are often wide. In a table of…”) → pca-centre-covariance, L28 (“PCA works on a data table with n rows and p columns. Each row is…”).
- Recap L7, covariance. Paired deviations (−2,−2),(0,2),(2,0) give sample cross-product 4/2=2. Swapping the columns leaves the number unchanged. [Prerequisite lesson](../../../content/lessons/covariance.yaml).
- Recap L9, eigen-svd. A(1,1)=3(1,1) for A=(2,1;1,2). In A=UΣVᵀ the orthogonal factors preserve length and the nonnegative singular values scale the singular directions. [Prerequisite lesson](../../../content/lessons/eigen-svd.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pca-centre-covariance | L22 → L30, L23 → L67, L24 → L44 | No embedded SVG |
| pca-first-component | L96 → L102, L97 → L149, L98 → L149 | L128, Five centred data points at (-10, -5), (-2, -11), (0, 0), (10, 5) and… (visible labels include first component, (−10, −5), (2, 11)) |
| pca-project-reconstruct | L183 → L189, L184 → L197, L185 → L201 | L208, The five centred listening points with the blue first-component line… (visible labels include first component, (−6, −8), length 5) |
| pca-choose-k | L274 → L339, L275 → L284, L276 → L290, L277 → L321 | L293, A scree plot of the example PVEs 0.70, 0.12, 0.08, 0.06 and 0.04 for… (visible labels include elbow, 4, PVE) |
