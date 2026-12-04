# Train test split

[James et al., ch. 5, validation-set and cross-validation estimates](https://hastie.su.domains/ISLR2/Slides/Ch5_Resampling_Methods.pdf)

| Passage and checked fields | Verification |
|---|---|
| tts-why-hold-out — tldr L23, explain L27, Compare a fitted line with memorised prices L28, figure/accessible description L35, Training error and test error L83, What a test error can't tell us L89, worked L94 | Line and memorizer training MSEs 250 and 0 reverse order on validation, 400 and 1600. Held-out scores estimate performance for comparable future data. |
| tts-three-splits — tldr L124, explain L128, Three sets, three jobs L129, A split of 1,000 sales L137, figure/accessible description L142, worked L164 | 700+150+150=1000. The final holdout score is 480 after B was selected. |
| tts-hyperparameters — tldr L191, explain L195, What training learns, and what we choose L196, Choosing with the validation set L200, figure/accessible description L205, Why not use the training error? L240, worked L245 | C wins training at 280; B wins validation at 460. Reporting B’s 480 on untouched data avoids reusing the selection score. |
| tts-leakage — tldr L273, explain L277, What data leakage is L278, Two ways test data sneaks in L282, figure/accessible description L287, Keep information inside its split L325, worked L332 | Including the test value 160 changes the training imputation mean from 100 to 115. Fifteen duplicate zero-loss rows depress the apparent average from 500 to 450. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
