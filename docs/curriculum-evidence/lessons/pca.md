# Pca

[James et al., ch. 12, PCA, variance explained, clustering objective and algorithm](https://hastie.su.domains/ISLR2/Slides/Ch12_Unsupervised_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| pca-centre-covariance — tldr L21, explain L25, Centring the data L26, Covariance L34, The covariance matrix L42, worked L49, Python L71 | The sample means are 30 and 40. The sample covariance computed using 4 degrees of freedom is [[52,36],[36,73]], matching the code. |
| pca-first-component — tldr L95, explain L99, Scores along a direction L100, The first principal component L113, figure/accessible description L128, worked L150 | Multiplying covariance by (.6,.8) gives (60,80), so this eigenvalue is 100. The orthogonal direction has eigenvalue 25 by the trace. Projected sample variance is 100. |
| pca-project-reconstruct — tldr L182, explain L186, Keeping the first few directions L187, Rebuilding an example L195, figure/accessible description L208, worked L231, Python L250 | The first centered example (−10,−5) has score −10. Reconstructing with one component gives (24,32), residual (−4,3) of length five, perpendicular to (.6,.8). Code agrees. |
| pca-choose-k — tldr L273, explain L278, Proportion of variance explained L279, Choosing $k$ L288, figure/accessible description L293, Limitations L319, worked L324, Python L337 | PVE values .8 and .2 sum to one, matching code. Converting only one feature to seconds multiplies its variance by 3600 and its covariance by 60, changing covariance PCA. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
