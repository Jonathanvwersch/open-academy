# Feature engineering

[James et al., ch. 3, least squares and multiple regression](https://hastie.su.domains/ISLR2/Slides/Ch3_Linear_Regression.pdf)

| Passage and checked fields | Verification |
|---|---|
| fe-standardize — tldr L17, explain L21, Measure from the average L22, Why the scale matters in training L32, Use the same scale for new requests L38, What if every value is the same? L42, worked L45, figure/accessible description L63, Python L84 | Training population mean 20 and SD 10 transform 40 to z=2, matching the code. Reuse the training statistics and handle zero spread. |
| fe-one-hot — tldr L104, explain L108, One column per category L109, Compare reply times with English L123, worked L128, Python L151 | Changing to English as the intercept yields baseline 12 and deltas 2,6. Full one-hot code selected exactly the second language. |
| fe-polynomial — tldr L168, explain L172, Use a square to make a curve L173, figure/accessible description L182, Let one input change the effect of another L197, Limitations L201, worked L204, Python L226 | At x=3,u=2 the interaction model 1+2x²+xu gives 25 as executed. It is linear in its fitted coefficients. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L243 | fe-standardize | Training mean 20 and scale 10 map a new count 40 to 2. Using the test data to refit the scale changes the transformation. |
| Bullet 2, L244 | fe-one-hot | A full three-category encoding activates one of three coordinates; omitting a baseline category changes that representation. |
| Bullet 3, L245 | fe-polynomial | The x² term curves predictions in raw x despite linearity in fitted coefficients. Differentiating an xu term with respect to x gives u. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/feature-engineering.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Adding x² as a feature makes a linear predictor in its learned coefficients represent a curved function of x. A feature used at prediction time must be computable from inputs available then.

- Opening L12 (“Feature engineering builds model inputs, called…”) → fe-standardize, L24 (“A numerical feature holds numbers that measure an amount, such…”).
- Recap L6, linear-regression. For w=(2,−1), x=(3,4), b=1, prediction is 3. Writing many x as rows applies this same coefficient vector to every row. [Prerequisite lesson](../../../content/lessons/linear-regression.yaml).
- Recap L8, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| fe-standardize | L18 → L52, L19 → L52, L20 → L78 | L63, Two number lines align raw word counts 10, 20 and 30 with… (visible labels include Word count, 30, 1) |
| fe-one-hot | L105 → L111, L106 → L111, L107 → L127 | No embedded SVG |
| fe-polynomial | L169 → L177, L170 → L199, L171 → L215 | L182, A graph of predicted milliseconds versus word count. The straight… (visible labels include Predicted ms, 0, Word count) |
