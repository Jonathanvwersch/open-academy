# Perplexity

Both embedded graphics were rendered and their accessibility descriptions compared with their row and column labels.

| Passage | Occurrences and checks |
| --- | --- |
| PPL-L01, D2L §8.3.2.1 Eqs. 8.3.5–8.3.6 | Objective, recaps, where_this_fits, ppl-score-tokens.tldr, explain “The probability of the observed text”, “Adjust for the number of tokens”, “Find perplexity from average loss”, worked 1–4, SVG 1 and summary 1–2. For N>0 observed conditional probabilities, PPL=(∏p)^(−1/N). The table assigns 1/2 to passed after build and 1/8 to today after build passed. Q=1/16, its geometric mean is 1/4 and its perplexity 4; in bits, losses 1 and 3 average 2 and 2²=4. For positive probabilities log addition proves exp(mean negative natural log)=PPL. If an observed token has zero probability, the extended-real limit is infinity. The prediction need not be top-ranked. [D2L](https://d2l.ai/chapter_recurrent-neural-networks/language-model.html#perplexity) |
| PPL-L02, scikit-learn §3.1 introductory train/test and model selection; HF perplexity definition and sliding-window strategy | ppl-compare-models.tldr, explain “Which texts go into training and testing?”, “Score the same tokens in both models”, worked 1–3, SVG 2 and summary 3–4/Next. Training, selection and final-evaluation roles match the graphic. Overlap or repeated selection on the test set can bias a final estimate. Two scored tokens vs four at Q=1/16 give PPL 4 vs 2. Context and scored target set must match as well as tokenizer. On the specified dev message Q_A=1/16, Q_B=1/4 and PPL_A=4, PPL_B=2; one message is insufficient to select a model for the entire distribution. A corpus likelihood does not score diagnosis accuracy. Mixture-of-experts is next in the course order. [scikit-learn](https://scikit-learn.org/stable/modules/cross_validation.html#cross-validation-evaluating-estimator-performance) · [Hugging Face](https://huggingface.co/docs/transformers/perplexity) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/perplexity.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. If the model assigns .25 to every observed token, mean negative log probability is ln 4 and perplexity is exactly 4. Comparability requires a common tokenization and evaluated span.

- Opening L13 (“Perplexity measures how much probability a…”) → ppl-score-tokens, L51 (“If one probability q per token gives the same product, then…”).
- Opening L15 (“If two observed tokens have a combined…”) → ppl-score-tokens, L55 (“A higher geometric mean probability for the observed tokens…”).
- Opening L17 (“To see how well a finished model predicts new…”) → ppl-compare-models, L113 (“The training set is the group of logs the model learns from. The…”).
- Recap L7, autoregressive-lm. For tokens a,b,c the sequence mass factors as P(a)P(b|a)P(c|a,b). The prediction giving the factor for c can only see a,b. [Prerequisite lesson](../../../content/lessons/autoregressive-lm.yaml).
- Recap L9, information-theory. For a known class with predicted probability 1/4, its log loss is ln 4 nats or 2 bits. Cross-entropy averages these surprises according to the target distribution. [Prerequisite lesson](../../../content/lessons/information-theory.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ppl-score-tokens | L23 → L32, L24 → L51, L25 → L51, L26 → L75 | L35, After build, score passed with probability one half. After build… (visible labels include Tokens read, passed, 1/8) |
| ppl-compare-models | L105 → L113, L106 → L113, L107 → L136 | L116, Three separate groups of build logs: training logs to train the… (visible labels include Training logs, Choose a model, Evaluate the final model) |
