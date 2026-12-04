# Pretraining

Rendered the pipeline/packing, scaling and assistant-stage figures. Checked their descriptions and numbers alongside the worked examples.

| Passage | Occurrences and checks |
| --- | --- |
| PT-L01, Brown et al. §2.2, Appendix A and autoregressive shifted targets | Objective, recaps, introduction, pt-training-data.tldr, explain “Where the text comes from”, “Cleaning, tokenizing and packing”, worked 1–4, duplicate counterexample, first SVG and summary. GPT-3 uses filtering and document-level fuzzy deduplication. Toy exact duplication removes a seven-token document. The two retained documents contribute 7+4=11 tokens with boundaries. Two disjoint full windows of four leave three unused and give six within-window targets. Keeping the duplicate yields 18 tokens, four windows and 12 targets. The diagram's first two spans each contain four tokens; the last three are explicitly excluded. This is one packing convention. [GPT-3](https://arxiv.org/pdf/2005.14165v4#page=8) |
| PT-L02, Kaplan §2.1 Table 1 p. 7; Brown §2.1 Table 2.1; Llama 3 §3.3 p. 9 | pt-training-compute.tldr, explain “Counting operations”, “The compute formula”, “What that means in time”, worked 1–5 and summary. Typical dense parameter multiply/add costs give ~2 forward and ~4 backward FLOPs/token. Kaplan's estimate abstracts away other operations; sparse routing and long-context attention change costs. For 10⁶ and 2×10⁷ the estimate is 1.2×10¹⁴, or 1.2 seconds at sustained 10¹⁴ FLOP/s. GPT-3 gives 3.15×10²³ FLOPs, or about 100 years at that hypothetical rate. Device rates add ideally; Llama 3 reports a large run using up to 16k GPUs. [Kaplan](https://arxiv.org/pdf/2001.08361v1#page=7) · [GPT-3](https://arxiv.org/pdf/2005.14165v4#page=8) · [Llama 3](https://arxiv.org/pdf/2407.21783#page=9) |
| PT-L03, Kaplan Fig. 1, Hoffmann et al. §1 and Appendix Table A3 p. 26 | pt-scaling-laws.tldr, explain “Loss against compute”, “Scaling laws”, “Splitting the budget”, worked 1–5, scaling SVG and summary. Log-spaced compute multipliers 1/10/100/1000 give 4/3.6/3.24/2.916 under the toy 0.9 ratio: equally spaced points on log axes. This curve is illustrative. Chinchilla's 1.4T/70B=20; the 1B row in the primary appendix reports 20.0B and 27.1B tokens from different methods. Under D=20P, C=120P²; 1.2×10¹⁶ gives P=10⁷,D=2×10⁸. Predicted toy loss after two decades is 3.24. [Kaplan](https://arxiv.org/pdf/2001.08361v1#page=3) · [Chinchilla appendix](https://arxiv.org/pdf/2203.15556v1#page=26) |
| PT-L04, InstructGPT §3.5, DeepSeek-R1 reward discussion | pt-training-pipeline.tldr, explain “From raw text to an assistant”, “What pretraining produces”, “Post-training”, worked 1–4, last SVG, summary/Next. A base model can continue text. InstructGPT uses supervised demonstrations followed by preference reward modeling and policy optimization. Checkable task reward is another possible method. The graphic presents one illustrative pipeline. For P=10⁹, 20P=2×10¹⁰ pretraining tokens; 10⁴ examples of 500 tokens give 5×10⁶ fine-tuning tokens. At the same dense 6P cost, totals 1.2×10²⁰ and 3×10¹⁶ differ by 4,000. This ratio only follows from the stated example. Distributed-training follows in the course. [InstructGPT](https://arxiv.org/pdf/2203.02155v1#page=9) · [DeepSeek-R1](https://arxiv.org/pdf/2501.12948#page=3) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L329 | pt-training-data | Adjacent-token targets under a causal mask give T−1 within-window targets for T tokens, absent extra boundary targets. |
| Bullet 2, L330 | pt-training-compute | Roughly 2P operations per token in the dense forward and about twice that again for backward give the 6PD estimate; omitted attention work can matter. |
| Bullet 3, L331 | pt-scaling-laws | Chinchilla’s training allocation is an empirical compute-optimal finding for its setting. Twenty tokens per parameter is not a universal scaling law. |
| Bullet 4, L332 | pt-training-pipeline | Preparing data, fitting the base predictor and post-training for intended behavior are distinct stages with different evaluations. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/pretraining.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. The dense decoder estimate 6ND counts approximate forward and backward training FLOPs for N active parameters across D tokens. It omits other costs and changes under sparse activation.

- Opening L15 (“Pretraining is the initial training stage that…”) → pt-training-compute, L131 (“where P is the number of parameters and D is the number of…”).
- Opening L17 (“The targets come from the text itself. Each…”) → pt-training-pipeline, L294 (“The result is a base model , a model that has learned to…”).
- Recap L7, autoregressive-lm. For tokens a,b,c the sequence mass factors as P(a)P(b|a)P(c|a,b). The prediction giving the factor for c can only see a,b. [Prerequisite lesson](../../../content/lessons/autoregressive-lm.yaml).
- Recap L9, tokenization. A fixed token ID indexes a vocabulary entry. A text of two words can yield more than two subword tokens, depending on the vocabulary and algorithm. [Prerequisite lesson](../../../content/lessons/tokenization.yaml).
- Recap L11, backpropagation. For h=wx and L=h², a reverse pass multiplies the arriving slope 2h by local slopes x or w. If w occurs twice its separate contributions add. [Prerequisite lesson](../../../content/lessons/backpropagation.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pt-training-data | L23 → L29, L24 → L33, L25 → L72 | L38, Top: the data stages as four boxes joined by arrows, filter,… (visible labels include 1. Filter, mat, each window of T = 4…) |
| pt-training-compute | L108 → L131, L109 → L116, L110 → L149 | No embedded SVG |
| pt-scaling-laws | L173 → L245, L174 → L245, L175 → L227 | L193, Loss against training compute on logarithmic axes, with each compute… (visible labels include 4, 100, loss (log scale)) |
| pt-training-pipeline | L262 → L294, L263 → L298, L264 → L302 | L271, The LLM training pipeline from left to right: text data, then a… (visible labels include Text data, usually far less compute, evaluate on development…) |
