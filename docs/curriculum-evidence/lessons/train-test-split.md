# Train test split

[James et al., ch. 5, validation-set and cross-validation estimates](https://hastie.su.domains/ISLR2/Slides/Ch5_Resampling_Methods.pdf)

| Passage and checked fields | Verification |
|---|---|
| tts-why-hold-out — tldr L23, explain L27, Compare a fitted line with memorised prices L28, figure/accessible description L35, Training error and test error L83, What a test error can't tell us L89, worked L94 | Line and memorizer training MSEs 250 and 0 reverse order on validation, 400 and 1600. Held-out scores estimate performance for comparable future data. |
| tts-three-splits — tldr L124, explain L128, Three sets, three jobs L129, A split of 1,000 sales L137, figure/accessible description L142, worked L164 | 700+150+150=1000. The final holdout score is 480 after B was selected. |
| tts-hyperparameters — tldr L191, explain L195, What training learns, and what we choose L196, Choosing with the validation set L200, figure/accessible description L205, Why not use the training error? L240, worked L245 | C wins training at 280; B wins validation at 460. Reporting B’s 480 on untouched data avoids reusing the selection score. |
| tts-leakage — tldr L273, explain L277, What data leakage is L278, Two ways test data sneaks in L282, figure/accessible description L287, Keep information inside its split L325, worked L332 | Including the test value 160 changes the training imputation mean from 100 to 115. Fifteen duplicate zero-loss rows depress the apparent average from 500 to 450. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L357 | tts-why-hold-out | Line-model training MSE 250 and validation MSE 400 use disjoint sales and estimate different quantities. Future relevance depends on representative evaluation data. |
| Bullet 2, L358 | tts-three-splits | The 700/150/150 split has distinct fitting, selection and final-scoring roles. |
| Bullet 3, L359 | tts-hyperparameters | The lowest training error selects C but the lowest validation error selects B, showing why fitting and model selection differ. |
| Bullet 4, L360 | tts-leakage | Copying a sale across splits or fitting imputation on their union gives access to held-out information and changes the reported error. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/train-test-split.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split.

- Opening L15 (“Start with a pool of examples, such as past…”) → tts-three-splits, L131 (“The training set supplies the examples that fit each model's…”).
- Opening L17 (“Imagine a rule that remembers the exact price…”) → tts-why-hold-out, L32 (“We set aside two sales for validation and train on the other…”).
- Recap L7, supervised-learning. A labeled pair (x,y) supplies the target against which the model prediction is scored. New examples need no target for inference. [Prerequisite lesson](../../../content/lessons/supervised-learning.yaml).
- Recap L9, loss-functions. Residuals +2 and −2 average to zero, while MAE and MSE are 2 and 4. The chosen training loss controls how examples contribute. [Prerequisite lesson](../../../content/lessons/loss-functions.yaml).
- Recap L11, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| tts-why-hold-out | L24 → L85, L25 → L85, L26 → L95 | L35, Six house sales. Four blue training sales: 60, 80, 100 and 140 square… (visible labels include training set: the models…, +10, prices and errors in…) |
| tts-three-splits | L125 → L131, L126 → L161, L127 → L131 | L142, A bar of 1,000 house sales split in proportion into 700 blue training… (visible labels include 1,000 house sales, 150, test: scores the chosen…) |
| tts-hyperparameters | L192 → L198, L193 → L202, L194 → L202 | L205, Three columns, one for each choice of inputs: A uses size; B uses… (visible labels include A: size, 460, test error 480) |
| tts-leakage | L274 → L280, L275 → L280, L276 → L327 | L287, Two leaks. Left: sale 17 appears in both the training set and the… (visible labels include 1. The same sale in two…, fix: keep one copy, in…, fix: training sizes…) |
