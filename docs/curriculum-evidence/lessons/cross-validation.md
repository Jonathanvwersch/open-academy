# Cross validation

[James et al., ch. 5, validation-set and cross-validation estimates](https://hastie.su.domains/ISLR2/Slides/Ch5_Resampling_Methods.pdf)

| Passage and checked fields | Verification |
|---|---|
| cv-rotate-folds — tldr L20, explain L24, Use each group once for validation L25, figure/accessible description L34, Train a fresh model each round L64, worked L67, Python L75 | Executed the three folds. Each validation set contains exactly the two observations absent from its corresponding four-row training set. Refit preprocessing and parameters in each fold. |
| cv-average-errors — tldr L103, explain L107, Combine the validation errors L108, What changes when you use more folds? L122, worked L127 | Equal-size fold MSEs 5,6,10 average to 7. The pooled per-example mean requires size weighting if folds differ. |
| cv-choose-and-test — tldr L161, explain L165, Compare models on the same examples L166, Fit once more and give the final score L172, figure/accessible description L177, worked L193 | The two-input model has CV MSE 6. Final refitting uses all development folds; errors 0 and 4 on independent test examples give test MSE 8. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L221 | cv-rotate-folds | The three-fold code selects each two-row group exactly once and excludes it from that round’s fit. |
| Bullet 2, L222 | cv-average-errors | Fold errors 5,6,10 give mean 7. That is the unweighted fold mean; with unequal folds a pooled per-example loss may differ. |
| Bullet 3, L223 | cv-average-errors | Setting k equal to the number of observations leaves one per validation fold. |
| Bullet 4, L224 | cv-choose-and-test | A shared fold assignment gives like-for-like comparisons; the final unused test set supplies a different estimate after refitting. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/cross-validation.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. In five-fold CV each row is held out in exactly one fold. Preprocessing must fit separately on each fold's training partition. Repeated tuning on the CV results justifies an untouched final test split.

- Opening L13 (“Cross-validation estimates prediction error by…”) → cv-choose-and-test, L170 (“Why use cross-validation error to choose? A model can get a low…”).
- Opening L15 (“A single validation set might happen to contain…”) → cv-choose-and-test, L174 (“Keep the chosen candidate's inputs and train a new model on all…”).
- Recap L7, train-test-split. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split. [Prerequisite lesson](../../../content/lessons/train-test-split.yaml).
- Recap L9, overfitting. A rule that memorizes sample-specific noise can reduce empirical training loss without lowering the expected loss of a new independent observation. [Prerequisite lesson](../../../content/lessons/overfitting.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| cv-rotate-folds | L21 → L27, L22 → L27, L23 → L27 | L34, Three rounds with groups A, B and C. Round 1 validates on A and… (visible labels include Group A, Round 2, Validate) |
| cv-average-errors | L104 → L110, L105 → L110, L106 → L110 | No embedded SVG |
| cv-choose-and-test | L162 → L174, L163 → L202, L164 → L174 | L177, On the left, the data in the folds are used to compare candidates and… (visible labels include Data in the folds, Compare candidates, Score the final fit) |
