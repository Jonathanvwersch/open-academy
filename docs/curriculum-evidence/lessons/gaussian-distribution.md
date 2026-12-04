# Gaussian distribution

[Goodfellow, Bengio and Courville, §§3.3–3.9, distributions, conditioning and Gaussian variables](https://www.deeplearningbook.org/contents/prob.html)

| Passage and checked fields | Verification |
|---|---|
| gauss-centre-spread — tldr L22, explain L27, Readings around a centre L28, Why we square the distances L34, Taking the square root L46, worked L53 | Readings centered on 100 have squared deviations totaling 20; descriptive variance 4 and SD 2 use divisor 5. Sample variance would instead divide by 4. |
| gauss-bell-area — tldr L76, explain L80, Grouping response times into intervals L81, figure/accessible description L92, Height times width gives area L99, Chances within one, two or three standard deviations L107, worked L112 | 96 to 104 corresponds to ±2σ and approximately .9545 probability. Density times narrow bin width approximates mass. |
| gauss-density-formula — tldr L135, explain L139, Distance from the centre L140, figure/accessible description L147, How height falls away from the peak L158, Keeping area equal to one L166, worked L173 | At σ=2 the peak density is about .1995 per ms, half the σ=1 peak. The peak to one-SD density ratio is exp(.5)≈1.65. |
| gauss-small-effects — tldr L200, explain L204, Adding independent changes L205, figure/accessible description L212, figure/accessible description L222, When a bell becomes useful L229, Limitations L235, worked L240 | Independent fair dice total 7 in six of 36 ordered pairs. Many regular small contributions can approach normality; frequent delays 24.5 SD out contradict that tail model. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
