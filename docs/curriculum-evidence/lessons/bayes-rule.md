# bayes-rule

This topic enters the five AI courses through a hard prerequisite. [Lesson YAML](../../../content/lessons/bayes-rule.yaml) · [Goodfellow, Bengio and Courville, §§3.3–3.6 and 3.12](https://www.deeplearningbook.org/contents/prob.html)

| Field occurrence in lesson YAML | Independent check |
|---|---|
| Objective L3, recap L7, opening L8 | Conditioning on a flag restricts the denominator to the 30 flagged messages. Next topic’s binomial counts additionally require independent fixed-probability trials. |
| bayes-joint, TLDR L17, L18, L19, explanation L21, L32, worked L39 | Joint masses for the four disjoint cells are .18,.02,.12,.68. They sum to 1. Each record has one message type and one flag status. |
| bayes-marginal, TLDR L59, L60, L61, explanation L63, L86, worked L93, figures and accessible descriptions L70 | The blue column holds 18+12=30 of 100. Row totals are 20 and 80. Summing joint cells works because the message types partition that column. |
| bayes-conditional, TLDR L114, L115, L116, explanation L118, L141, L151, worked L154, figures and accessible descriptions L125 | The orange outline restricts the denominator to 30. Shares 18/30 and 12/30 sum to 1. Conditioning needs positive mass. |
| bayes-update, TLDR L177, L178, L179, explanation L181, L191, worked L214, figures and accessible descriptions L200 | The two arrows into the flagged box supply .20×.90=.18 and .80×.15=.12. Thus .18/.30=.60 while the reverse conditional is .90. |
| Summary bullet 1, L237 | Joint masses for the four disjoint cells are .18,.02,.12,.68. They sum to 1. Each record has one message type and one flag status. |
| Summary bullet 2, L238 | The blue column holds 18+12=30 of 100. Row totals are 20 and 80. Summing joint cells works because the message types partition that column. |
| Summary bullet 3, L239 | The orange outline restricts the denominator to 30. Shares 18/30 and 12/30 sum to 1. Conditioning needs positive mass. |
| Summary bullet 4, L240 | The two arrows into the flagged box supply .20×.90=.18 and .80×.15=.12. Thus .18/.30=.60 while the reverse conditional is .90. |

Every SVG was rendered. The figure rows above identify the depicted quantities, plotted coordinates or transformations checked against the accessible descriptions.

## Opening and recap checks

- Opening L11. In a 100-message finite population, evidence “flagged” retains 30 messages. Of these, 18 are spam, whereas 18 of the 20 spam messages get flagged. This distinguishes posterior from sensitivity.
- Recap L7. Conditioning on a positive-probability event divides its joint intersection by its own mass. For the flag this is .18/.30.
