# Encoder-decoder

Reviewed all three rendered inline SVGs and their accessibility labels. The learner example uses individual words as tokens and supplies its own attention scores.

| Passage | Occurrences and checks |
| --- | --- |
| ED-L01, Vaswani §§3.1, 3.2.3 and Devlin et al. §§3, 3.1 and §5.4 | Objective, recaps, where_this_fits, ed-read-both-sides.tldr, explain “How an encoder reads a sentence”, “Learn from a missing token”, worked 1–3, SVG 1 and summary 1. The encoder preserves token slots, lets a token access both directions and can supply contextual token representations for tagging. In the bank example all three arrows correctly terminate at the middle token. BERT selects 15% of token positions and replaces 80% of selected tokens with [MASK]; the original token remains the target including when another replacement policy is used. A context clue does not guarantee the predicted label. [BERT](https://arxiv.org/pdf/1810.04805#page=4) · [Transformer](https://arxiv.org/pdf/1706.03762v7#page=5) |
| ED-L02, Vaswani §3.2.3 p. 5, Brown et al. §§1–2 | ed-continue-text.tldr, explain “Use the text available so far”, “Train on the next token”, “When a label needs later words”, worked 1–2, SVG 2 and summary 2. Autoregressive decoding successively extends one sequence. Restricting all self-attention rows to the prefix prevents an indirect future path through an earlier position. At bank, the first two positions are available and lends is a target. The graphic places its red cross on the future path; a hypothetical token tag at that position could not use this future clue. [GPT-3](https://arxiv.org/pdf/2005.14165v4#page=6) · [Transformer](https://arxiv.org/pdf/1706.03762v7#page=5) |
| ED-L03, Raffel et al. §2.1, §3.1.1 p. 11, §3.2.1 pp. 15–16 and Vaswani §3.2 Eq. 1 | ed-read-separate-input.tldr, explain “How the decoder reads the source” and “Score the input tokens for each query”, worked 1–4 and executable Python, SVG 3, summary 3, Next. Encoder keys and values are read by queries from the decoder self-attention path. The rendered blue and orange arrows have the correct sources. Cross-attention rows correspond to target positions and columns to available source positions. Padding can exclude unused slots. This example explicitly adopts the original scaled rule. At key width one, q=1 yields logits (0,ln 2,0), exponentials (1,2,1), weights (.25,.5,.25), and .75+4+1.25=6. Ran the published loop and obtained 6.0. The next topic is autoregressive-lm. [T5](https://arxiv.org/pdf/1910.10683#page=11) · [Transformer](https://arxiv.org/pdf/1706.03762v7#page=4) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/encoder-decoder.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A decoder self-attention row may only use its output prefix, while cross-attention keys and values can come from all available encoded input positions.

- Opening L13 (“An encoder-decoder is a model with two parts.…”) → ed-read-separate-input, L127 (“Cross-attention uses a query from one sequence to read keys and…”).
- Opening L15 (“BERT, GPT and T5 show how the design changes…”) → ed-read-separate-input, L127 (“Cross-attention uses a query from one sequence to read keys and…”).
- Recap L7, transformer-block. Self-attention mixes allowed positions. The MLP applies the same operation independently at each position; residual additions require compatible widths. [Prerequisite lesson](../../../content/lessons/transformer-block.yaml).
- Recap L9, causal-masking. In a three-position score table, position 2 may attend to keys 1,2. Removing position 3 before row normalization makes its weight zero. [Prerequisite lesson](../../../content/lessons/causal-masking.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ed-read-both-sides | L22 → L28, L23 → L53, L24 → L44 | L33, The words the, bank, and lends all send information to the vector for… (visible labels include the, bank, lends, Vector for “bank”) |
| ed-continue-text | L70 → L76, L71 → L76, L72 → L82 | L85, Under the causal mask, the words the and bank send information to the… (visible labels include the, bank, lends, Vector for “bank”) |
| ed-read-separate-input | L121 → L127, L122 → L127, L123 → L127 | L134, The encoder takes the bank lends and supplies three keys and values… (visible labels include the bank lends, Cross-attention, Mixture for “banque”) |
