# Cross validation

[James et al., ch. 5, validation-set and cross-validation estimates](https://hastie.su.domains/ISLR2/Slides/Ch5_Resampling_Methods.pdf)

| Passage and checked fields | Verification |
|---|---|
| cv-rotate-folds — tldr L20, explain L24, Use each group once for validation L25, figure/accessible description L34, Train a fresh model each round L64, worked L67, Python L75 | Executed the three folds. Each validation set contains exactly the two observations absent from its corresponding four-row training set. Refit preprocessing and parameters in each fold. |
| cv-average-errors — tldr L103, explain L107, Combine the validation errors L108, What changes when you use more folds? L122, worked L127 | Equal-size fold MSEs 5,6,10 average to 7. The pooled per-example mean requires size weighting if folds differ. |
| cv-choose-and-test — tldr L161, explain L165, Compare models on the same examples L166, Fit once more and give the final score L172, figure/accessible description L177, worked L193 | The two-input model has CV MSE 6. Final refitting uses all development folds; errors 0 and 4 on independent test examples give test MSE 8. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
