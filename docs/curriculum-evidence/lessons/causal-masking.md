# Causal masking

The two embedded SVGs were rendered, inspected and compared with the accessibility descriptions.

| Passage | Occurrences and checks |
| --- | --- |
| CM-L01, Vaswani §§3.1, 3.2.3 pp. 3–5, Fig. 1 | Objective, recap, introduction, cm-hide-future.tldr and explain “Guessing the next word”, “The problem with looking ahead”, “Which positions each word may see”, worked 1–3, SVG 1, summary 1 and 4. To score next-token targets, make position t depend only on the prefix through t. Row lengths 1,2,3,4 imply 10 allowed and 6 blocked entries of 16. In general they sum to T(T+1)/2. All green cells in the diagram are on or below the diagonal and are labeled “sees”; all others are crossed out. For successive causal attention layers an induction on the stack shows that every input to row t comes from a prefix ending at most at t. This assumes no other operation conveys future information. [Paper](https://arxiv.org/pdf/1706.03762v7#page=5) |
| CM-L02, §3.2.1 Eq. 1 and §3.2.3 masking paragraph | cm-mask-scores.tldr, explain “Turn blocked scores into zero weights”, “Adding the mask to the scores”, “How the mask changes each row”, worked 1–4, SVG 2 and summary 2–3. Softmax of (0,1,2,0) divides by 12.1073379274 and gives (.08259454,.22451524,.61029569,.08259454). Masking the last two entries first gives (.26894142,.73105858,0,0); the provided value vectors then give the output (.26894142,.73105858). Both plotted bar groups agree with their labels, ordering and blocked zeros. Setting a score to zero leaves a positive exponential. Zeroing a weight after normalization changes the sum, unless the surviving weights are renormalized. Every row in the causal case has at least its diagonal available. [Paper](https://arxiv.org/pdf/1706.03762v7#page=5) |
| CM-L03, §3.1 decoder, §3.2.3 | cm-mask-scores.worked “Add the mask to the full score grid”, its matrix and target table; Next. In the 3×3 matrix, row 2 with equal allowed scores yields (1/2,1/2,0). Input the/cat/sat and targets cat/sat/on score three pairs. The previous following sentence contradicted the table by denying sat a target. The repair identifies on as its target and distinguishes the case in which the text actually ends at sat. With no extra next token or end marker that latter case has only two targets. Encoder-decoder is the next course topic, and its decoder cross-attention can read the full encoded input. [Paper](https://arxiv.org/pdf/1706.03762v7#page=3) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/causal-masking.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. In a three-position score table, position 2 may attend to keys 1,2. Removing position 3 before row normalization makes its weight zero.

- Opening L11 (“Causal masking is a rule added to attention…”) → cm-hide-future, L93 (“A causal mask is a grid that lets position t attend to position…”).
- Opening L13 (“We need it to train a language model, which…”) → cm-hide-future, L32 (“Plain attention lets every position attend to every position. So…”).
- Recap L7, attention. Masking a future score to negative infinity yields exp(−∞)=0. Each permitted source's value receives its normalized attention weight. [Prerequisite lesson](../../../content/lessons/attention.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| cm-hide-future | L20 → L26, L21 → L32, L22 → L93 | L39, A 4 by 4 grid for the cat sat on. Each row is the word doing the… (visible labels include attended to: position j, ×, 10 allowed, 6 blocked) |
| cm-mask-scores | L122 → L200, L123 → L132, L124 → L180 | L147, Attention weights of position 2, cat, in the cat sat on, with scores… (visible labels include without the mask, 0.27, later words blocked) |
