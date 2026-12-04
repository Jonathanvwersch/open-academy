# Feature engineering

[James et al., ch. 3, least squares and multiple regression](https://hastie.su.domains/ISLR2/Slides/Ch3_Linear_Regression.pdf)

| Passage and checked fields | Verification |
|---|---|
| fe-standardize — tldr L17, explain L21, Measure from the average L22, Why the scale matters in training L32, Use the same scale for new requests L38, What if every value is the same? L42, worked L45, figure/accessible description L63, Python L84 | Training population mean 20 and SD 10 transform 40 to z=2, matching the code. Reuse the training statistics and handle zero spread. |
| fe-one-hot — tldr L104, explain L108, One column per category L109, Compare reply times with English L123, worked L128, Python L151 | Changing to English as the intercept yields baseline 12 and deltas 2,6. Full one-hot code selected exactly the second language. |
| fe-polynomial — tldr L168, explain L172, Use a square to make a curve L173, figure/accessible description L182, Let one input change the effect of another L197, Limitations L201, worked L204, Python L226 | At x=3,u=2 the interaction model 1+2x²+xu gives 25 as executed. It is linear in its fitted coefficients. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
