# Generalization

[Goodfellow et al., §§5.2–5.3](https://www.deeplearningbook.org/contents/ml.html) explains same-distribution assumptions and development versus test data.

| Passage and checked fields | Verification |
|---|---|
| gen-unseen-houses — tldr L19, explain L24, Where test houses come from L25, figure/accessible description L32, Two assumptions behind the check L48, What a test score can't promise L56, worked L61 | MAE on four unseen houses is (10+20+10+20)/4=15 thousand. Its relevance to future sales assumes representative independent observations and a fixed model. |
| gen-changed-source — tldr L76, explain L81, A new city can change the task L82, figure/accessible description L89, What changed in the distribution? L102, When an old score stops applying L112, worked L117 | Prices at identical sizes shift up 100 thousand in city B, giving both absolute errors 100 for the original city A model. Unchanged prediction function is compatible with changed accuracy. |
| gen-related-records — tldr L134, explain L139, One sale can appear twice L140, figure/accessible description L147, Choose the split for the intended use L162, What a better split still misses L168, worked L173 | Splitting duplicate sales by row leaks the same targets. Grouping H/H and J/J holds out an unseen house; counting both J copies duplicates a single error. The level of independence depends on prediction target. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
