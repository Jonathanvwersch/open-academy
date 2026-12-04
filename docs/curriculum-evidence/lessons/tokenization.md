# Tokenization

All three diagrams were rendered and checked against their accessibility descriptions and examples.

| Passage | Occurrences and checks |
| --- | --- |
| TOK-L01, Sennrich et al. §§2–3, GPT-2 encoder.py encode/decode | Objective, introduction, tok-text-to-ids.tldr, explain “Pieces and their numbers”, “Tokens, the vocabulary and token ids”, “Words or letters?”, worked 1–4, SVG 1 and summary 1–2. Table maps the,cat,sat,on,mat to 0,1,2,3,4. Original sentence maps to 0,1,2,3,0,4; swapping cat and mat gives 0,4,2,3,0,1. Decoding 4,3,0,1 yields “mat on the cat”. There are 17 letters plus five spaces, nine distinct letters plus space. Unknown-word replacement discards spelling distinctions; a character inventory can spell strings over its own alphabet. [Sennrich](https://arxiv.org/pdf/1508.07909#page=3) · [GPT-2 code](https://raw.githubusercontent.com/openai/gpt-2/master/src/encoder.py) |
| TOK-L02, Sennrich §3, Algorithm 1 and GPT-2 encoder.py bytes_to_unicode/bpe | tok-bpe-merges.tldr, explain “Start from letters, then join the commonest pairs”, “Three merges on our sentence”, “When two matches share a token”, “When to stop merging”, worked 1–5, SVG 2 and summary 3. For within-word merges, at occurs three times, then th and he each twice; the stated first-seen tiebreak selects th, followed by th+e twice. Lengths 17,14,12,10 and vocab size 9+3=12 match the diagram. The overlapping aa occurrences in aaa only allow one replacement. GPT-2 config size 50,257 less 256 bytes and one end marker gives 50,000 merges. [Paper](https://arxiv.org/pdf/1508.07909#page=3) · [Implementation](https://raw.githubusercontent.com/openai/gpt-2/master/src/encoder.py) · [Config](https://huggingface.co/openai-community/gpt2/raw/main/config.json) |
| TOK-L03, Sennrich §3 test-time application and GPT-2 encoder.py bpe/encode | tok-bpe-encode.tldr, explain “Using the merges on new text”, “How big should the vocabulary be?”, worked 1–5, SVG 3 and summary 4/Next. The graphic yields th/at and c/at/s after replaying the same three merges. “the cats sat” produces IDs (11,1,9,7,7,9). Without boundary symbols “cat sat” and “cats at” both yield c/at/s/at. Byte coverage handles all encodable UTF-8 text. The four-character estimate is specifically an English rule of thumb; actual lengths vary. Embeddings is the next course topic. [GPT-2](https://raw.githubusercontent.com/openai/gpt-2/master/src/encoder.py) · [English estimate](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens) |
| TOK-L04, subtoken tasks, arithmetic and coverage | tok-bpe-encode.explain “Limitations”. Token lookup does not explicitly supply characters within a piece. Spelling knowledge may still be learned. Experimental changes to number tokenization affect arithmetic performance, and low-coverage languages can need more tokens. These are empirical tendencies, not impossibility claims. [Character tasks, abstract](https://aclanthology.org/2025.findings-emnlp.719.pdf#page=1) · [Number tokenization, abstract](https://arxiv.org/abs/2402.14903) · [Multilingual token costs, introduction](https://arxiv.org/pdf/2305.15425#page=2) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/tokenization.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A fixed token ID indexes a vocabulary entry. A text of two words can yield more than two subword tokens, depending on the vocabulary and algorithm.

- Opening L8 (“Tokenization turns text into a list of numbers…”) → tok-bpe-encode, L315 (“Cutting text into multi-letter tokens causes three known…”).
- Opening L10 (“The way we split the text changes how many…”) → tok-text-to-ids, L83 (“A longer list gives the same model more token positions to…”).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| tok-text-to-ids | L16 → L22, L17 → L22, L18 → L22 | L27, The sentence the cat sat on the mat cut at the spaces into six word… (visible labels include the, text cut into tokens, mat) |
| tok-bpe-merges | L111 → L117, L112 → L200, L113 → L121 | L135, Byte-pair encoding on the cat sat on the mat, one row per merge.… (visible labels include start, single letters:…, t, at) |
| tok-bpe-encode | L247 → L253, L248 → L253, L249 → L253 | L258, The three learned merges applied in order to two words that were not… (visible labels include start, no change, no change) |
