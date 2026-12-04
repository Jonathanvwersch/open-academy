# Prompting

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| PROMPT-1 | objective, recap, where_this_fits, pr-task-in-prompt.tldr/explain/worked, summary | GPT-3 §1 Fig. 1.1 and §2 distinguish zero/one/few demonstrations and fine-tuning. GPT-2 §3.6 Table 4 describes the news summarization cue. In the toy case greedy decoding chooses the 0.6 token. Rendered first diagram and accessible description keep the cue in the input and label the continuation separately. [GPT-3](https://arxiv.org/pdf/2005.14165) · [GPT-2](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) |
| PROMPT-2 | pr-few-shot.tldr/explain/worked, prompt-building code, summary | GPT-3 §2.1–2.2 and Table 3.3 give context 2048, typical demonstration counts and TriviaQA 64.3%, 68.0%, 71.2%. This gain is 6.9 percentage points for the evaluated model/task. For equal length examples the toy capacity is floor(43/12)=3, and two demonstrations use 45 of 64 tokens including the response. The executed code and second rendered diagram/description place both labeled examples before the unlabeled review. |
| PROMPT-3 | pr-score-options.tldr/explain/worked, candidate scoring code, summary | GPT-3 §2.2 distinguishes normalized per-token likelihood and task-specific scoring. Autoregressive multiplication gives raw scores 0.25 versus 0.20; averaging log probabilities gives −1.386 versus −0.805. The executed code selected the second phrase under the declared score. Words and token counts are explicit assumptions of this example. |
| PROMPT-4 | pr-limits.tldr/explain/worked, summary | Lu et al. §2 and Fig. 3 vary demonstration order; Min et al. §4 Fig. 3 and App. C.1 compare randomly substituted labels on studied tasks. Neither result applies uniformly to every model/task. GPT-3 §4 and App. C investigate overlap. Toy evaluation gives 15/20 vs 12/20, a 15-point development gap, and 1000×500=500,000 shared tokens processed without caching. Final evaluation uses fresh reviews. [Lu et al.](https://aclanthology.org/2022.acl-long.556.pdf) · [Min et al.](https://aclanthology.org/2022.emnlp-main.759.pdf) · [GPT-3](https://arxiv.org/pdf/2005.14165) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L313 | pr-task-in-prompt | The prompt conditions model predictions at inference without updating weights in the described procedure. |
| Bullet 2, L314 | pr-few-shot | The demonstration pairs show the intended input-output mapping and format before a new item. Zero, one and multiple pairs yield distinct prompt conditions. |
| Bullet 3, L315 | pr-score-options | Multiplying conditional token probabilities gives answer likelihood; averaging logs gives the log geometric mean and changes the length comparison. |
| Bullet 4, L316 | pr-limits | Wording and demonstration order can change predictions; held-out examples supply evidence about the intended prompt distribution. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/prompting.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Changing instructions, examples or context changes the conditioned next-token distribution with the deployed weights fixed.

- Opening L12 (“Prompting is giving a trained language model a…”) → pr-task-in-prompt, L53 (“A prompt is the text given to a language model as the start of…”).
- Opening L14. Supervised fine-tuning updates model weights on labeled examples. Brown et al. §2 Fig. 2.1 distinguishes that update from inference with in-context demonstrations. Table 2.1 gives 175B parameters for the largest model. §§3.2–3.3 (Tables 3.3–3.4) report QA and translation under prompts. [Paper passages](../papers/models-and-systems.md)
- Recap L6, autoregressive-lm. For tokens a,b,c the sequence mass factors as P(a)P(b|a)P(c|a,b). The prediction giving the factor for c can only see a,b. [Prerequisite lesson](../../../content/lessons/autoregressive-lm.yaml).
- Recap L8, pretraining. A pretrained causal model assigns each continuation probability conditional on its prefix. An identical test passage in training can reward memorization, inflating an estimate for fresh text. [Prerequisite lesson](../../../content/lessons/pretraining.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pr-task-in-prompt | L20 → L26, L21 → L68, L22 → L53 | L31, A blue prompt box holds three lines: an instruction, the review The… (visible labels include Prompt, Sentiment:, Continuation) |
| pr-few-shot | L87 → L122, L88 → L140, L89 → L126, L90 → L134 | L97, A prompt drawn as a stack of four boxes inside a bracket marking the… (visible labels include Decide whether each…, Sentiment:, positive) |
| pr-score-options | L187 → L193, L188 → L199, L189 → L203 | No embedded SVG |
| pr-limits | L266 → L272, L267 → L301, L268 → L284 | No embedded SVG |
