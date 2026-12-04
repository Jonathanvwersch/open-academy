# Generalization

[Goodfellow et al., §§5.2–5.3](https://www.deeplearningbook.org/contents/ml.html) explains same-distribution assumptions and development versus test data.

| Passage and checked fields | Verification |
|---|---|
| gen-unseen-houses — tldr L19, explain L24, Where test houses come from L25, figure/accessible description L32, Two assumptions behind the check L48, What a test score can't promise L56, worked L61 | MAE on four unseen houses is (10+20+10+20)/4=15 thousand. Its relevance to future sales assumes representative independent observations and a fixed model. |
| gen-changed-source — tldr L76, explain L81, A new city can change the task L82, figure/accessible description L89, What changed in the distribution? L102, When an old score stops applying L112, worked L117 | Prices at identical sizes shift up 100 thousand in city B, giving both absolute errors 100 for the original city A model. Unchanged prediction function is compatible with changed accuracy. |
| gen-related-records — tldr L134, explain L139, One sale can appear twice L140, figure/accessible description L147, Choose the split for the intended use L162, What a better split still misses L168, worked L173 | Splitting duplicate sales by row leaks the same targets. Grouping H/H and J/J holds out an unseen house; counting both J copies duplicates a single error. The level of independence depends on prediction target. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L191 | gen-unseen-houses | The memorizing rule can fit a training sale without specifying an accurate price for a new house. |
| Bullet 2, L192 | gen-unseen-houses | When examples are independent samples of the intended future distribution and evaluation is held out, their average loss estimates that distribution’s risk. |
| Bullet 3, L193 | gen-changed-source | Adding 100 to prices at identical sizes changes the price conditional on size, leaving the original predictor systematically wrong. |
| Bullet 4, L194 | gen-related-records | Duplicates of the same house split across sets leak information. Chronological deployment calls for evaluation on later data. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/generalization.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A model can match every training price through a lookup table while its fallback gives arbitrary prices for new houses. Thus training accuracy alone leaves new-example performance unresolved.

- Opening L12 (“Generalization is a model's ability to make…”) → gen-unseen-houses, L27 (“A validation score tells us how well a model predicted on…”).
- Opening L14 (“Low validation error can mislead us if the…”) → gen-related-records, L170 (“Grouping houses removes the duplicate-house shortcut, but other…”).
- Recap L6, train-test-split. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split. [Prerequisite lesson](../../../content/lessons/train-test-split.yaml).
- Recap L8, overfitting. A rule that memorizes sample-specific noise can reduce empirical training loss without lowering the expected loss of a new independent observation. [Prerequisite lesson](../../../content/lessons/overfitting.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| gen-unseen-houses | L20 → L27, L21 → L52, L22 → L52, L23 → L58 | L32, One city sales source supplies four separate groups. Blue training… (visible labels include One city sales source, Test, Different houses, same…) |
| gen-changed-source | L77 → L84, L78 → L104, L79 → L104, L80 → L84 | L89, At house sizes 80 and 160 square metres, city A prices are 100 and… (visible labels include Price ( 1000s), 80, ● City B) |
| gen-related-records | L135 → L176, L136 → L142, L137 → L164, L138 → L166 | L147, A row split puts a copy of each house in both training and… (visible labels include Training, J copy 2, J copy 2) |
