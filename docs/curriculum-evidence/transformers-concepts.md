# Transformers concept descriptions and objectives

Reviewed catalog titles, descriptions and the ordered learning objectives for the concepts assigned in the five AI outlines. Each lesson link identifies the specific tasks, source passages, calculations and limitations used to check its catalog entry.

| Catalog ID | Check against the lesson |
|---|---|
| tokenization | The worked BPE merges count adjacent pairs and greedily build reusable symbols; vocabulary size trades off with sequence length. [Lesson passages](lessons/tokenization.md) |
| embeddings | Selecting a token row from the lookup table equals multiplying a one-hot row by that table. [Lesson passages](lessons/embeddings.md) |
| attention | The scaled QKᵀ row is normalized before weighting V. The learner calculates a concrete output and compares it with a changed query. [Lesson passages](lessons/attention.md) |
| multi-head-attention | The input projections produce per-head query/key/value dimensions, and concatenation precedes the output projection. [Lesson passages](lessons/multi-head-attention.md) |
| positional-encoding | Without position-dependent rules, permuting token rows permutes the output rows. A fixed causal mask invalidates that unrestricted symmetry. The revised objective names the assumption. [Lesson passages](lessons/positional-encoding.md) |
| transformer-block | The learner diagram places normalization before attention and before the MLP, keeping two residual additions. This identifies the pre-norm variant. [Lesson passages](lessons/transformer-block.md) |
| causal-masking | A causal row can read its own and earlier positions. The resulting logits at i score target i+1 in teacher forcing. [Lesson passages](lessons/causal-masking.md) |
| autoregressive-lm | Shifting one sequence supplies many input-target pairs. Causal masking allows parallel training even though sampled generation extends the prefix sequentially. [Lesson passages](lessons/autoregressive-lm.md) |
| mixture-of-experts | Top-k holds the number of equal-size expert evaluations fixed, while scoring a larger pool adds router work. A balancing loss encourages diverse assignments; expert-bias adjustment can also distribute work. Corrected both catalog fields, the lesson objective, and feedback for moe-balance-basics. The ablation explicitly removes all auxiliary losses. [DeepSeek-V3 §4.5.2](https://arxiv.org/html/2412.19437v2#S4.SS5.SSS2) [Lesson passages](lessons/mixture-of-experts.md) |
| pretraining | The lesson connects preparing tokenized data, optimizing next-token loss, evaluation, compute accounting and downstream adaptation. [Lesson passages](lessons/pretraining.md) |
| encoder-decoder | The three attention patterns answer which tokens are visible. Cross-attention uses a decoder query with keys and values from encoder outputs. [Lesson passages](lessons/encoder-decoder.md) |
| perplexity | Exponentiating mean token negative log likelihood gives the inverse geometric mean of realized token probabilities. Comparable tokenization, prompts and masks matter. [Lesson passages](lessons/perplexity.md) |
| distributed-training | Data replication, optimizer-state partitioning and splitting tensors or stages yield different communication and memory costs. Pipeline idle fraction assumes balanced stages and the specified schedule. [Lesson passages](lessons/distributed-training.md) |
| prompting | Learners compare demonstration counts, format examples and evaluate alternatives on held-out prompts. Mean log probability can mitigate candidate-length preference. [Lesson passages](lessons/prompting.md) |
| retrieval-augmented-generation | Retrieval dot products select passages passed to the generator; locating supporting text distinguishes retrieval failure from a response that disregards retrieved evidence. [Lesson passages](lessons/retrieval-augmented-generation.md) |
| tool-use-agents | The model proposes a structured call. An application executes it, returns an observation, and the next model input incorporates the result. [Lesson passages](lessons/tool-use-agents.md) |
| test-time-reasoning | Multiple sampled replies can be tallied by final answer or filtered by a verifier. Neither mechanism guarantees improvement for every problem. [Lesson passages](lessons/test-time-reasoning.md) |
| interpretability | Under the lesson’s linear readout, ablation and direct logit differences quantify influence on the tested examples. Attention weights alone cannot establish that influence. [Lesson passages](lessons/interpretability.md) |
