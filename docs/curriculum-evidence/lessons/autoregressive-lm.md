# Autoregressive language modeling

Rendered all three SVGs, inspected their descriptions and executed both Python blocks.

| Passage | Occurrences and checks |
| --- | --- |
| ALM-L01, D2L §8.3.1, probability chain rule; GPT-2 token table, Gemma 2 architecture | Objective, recaps 1–3, where_this_fits, alm-next-token.tldr, explain “One prediction at each position”, “The next-token distribution”, “The chance of several words in a row”, worked 1–4, SVG 1 and summary. Causal representations feed a vocabulary-sized linear output and row softmax. The toy has six positions and five distinct word types. With logits (0,0,1,0,0), sat receives .4046096752 and each other token .1488475812. The figure's .40/.15 labels agree. Condition on the initial “the”; the joint probability of the specified next two tokens is .5 × .4046096752 = .2023048376. Real vocabulary examples include 50,257 GPT-2 tokens and 256k Gemma 2 entries. [D2L](https://d2l.ai/chapter_recurrent-neural-networks/language-model.html#learning-language-models) · [GPT-2 config](https://huggingface.co/openai-community/gpt2/raw/main/config.json) · [Gemma 2](https://arxiv.org/pdf/2408.00118#page=3) |
| ALM-L02, D2L §8.3.2 Eq. 8.3.5, Vaswani §3.1 | alm-teacher-forcing.tldr, explain “Every word after the first is a target”, “All the predictions in one run”, “Training on the real earlier words”, worked 1–3, log identity and prefix loop, SVG 2 and summary. Six tokens yield five shifted targets without additional boundary tokens. The picture and executed loop both yield cat, sat, on, the, mat after successive true prefixes. The four-token example scores .5,q,.5 with q=.4046096752: loss terms .693147,.904832,.693147 average .76370893. Continuation likelihood .10115242 gives the same total negative log. One causally masked pass can evaluate every row since inputs are the known training tokens. [D2L](https://d2l.ai/chapter_recurrent-neural-networks/language-model.html#perplexity) · [Transformer](https://arxiv.org/pdf/1706.03762v7#page=3) |
| ALM-L03, Holtzman et al. §§1–2; Python random.random | alm-sampling.tldr, explain “Writing one token at a time”, “Taking the top word or drawing at random”, “Where generation goes wrong”, worked 1–4, SVG 3, code and summary/Next. With the named tie rule, greedy choice is repeatable and repetition is possible. Half-open intervals end at .2,.3,.4,.9,1; .35 falls in sat and .72 in on, matching marker positions. On the next row .30 falls in the. Executed loop returns on then the. Pair probability .5×.6=.30. The last-element fallback addresses floating rounding near 1. Later steps condition on the sampled history, including mistakes. Perplexity is the next course topic. [Holtzman et al.](https://arxiv.org/pdf/1904.09751#page=2) · [Python](https://docs.python.org/3/library/random.html#random.random) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L315 | alm-next-token | Each position normalizes a vocabulary-length score vector over the next token conditioned on its prefix. |
| Bullet 2, L316 | alm-next-token | The two-factor example follows the conditional product rule, with the first generated token added to the second factor’s prefix. |
| Bullet 3, L317 | alm-teacher-forcing | Pairing adjacent positions in T tokens gives T−1 targets. The last input in a pair cannot see its target. |
| Bullet 4, L318 | alm-sampling | Teacher forcing uses the observed prefix. At generation each sampled choice becomes part of the next prefix. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/autoregressive-lm.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For tokens a,b,c the sequence mass factors as P(a)P(b|a)P(c|a,b). The prediction giving the factor for c can only see a,b.

- Opening L15 (“An autoregressive language model writes text…”) → alm-next-token, L70 (“and read it as "the probability that the next token x_{t+1} is a…”).
- Opening L17 (“Why is it useful? Ordinary text already…”) → alm-teacher-forcing, L114 (“Now that the model gives a next-token distribution, how do we…”).
- Recap L7, causal-masking. In a three-position score table, position 2 may attend to keys 1,2. Removing position 3 before row normalization makes its weight zero. [Prerequisite lesson](../../../content/lessons/causal-masking.yaml).
- Recap L9, transformer-block. Self-attention mixes allowed positions. The MLP applies the same operation independently at each position; residual additions require compatible widths. [Prerequisite lesson](../../../content/lessons/transformer-block.yaml).
- Recap L11, classification-softmax. Scores (0,0) give (.5,.5). Adding the same shift cancels in normalization. The correct-class cross-entropy is −log p_y. [Prerequisite lesson](../../../content/lessons/classification-softmax.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| alm-next-token | L24 → L66, L25 → L32, L26 → L80 | L35, The prefix the cat goes into the model, which gives a probability for… (visible labels include the, 0.40, next word after “the cat”) |
| alm-teacher-forcing | L108 → L162, L109 → L160, L110 → L150 | L117, The sentence the cat sat on the mat split into five training… (visible labels include input, sat, position 3 sees “the cat…) |
| alm-sampling | L214 → L220, L215 → L226, L216 → L226 | L231, A line from 0 to 1 split into stretches whose lengths are the… (visible labels include the, 0.1, next word after “the cat…) |
