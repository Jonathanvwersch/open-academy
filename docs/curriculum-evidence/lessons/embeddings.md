# Embeddings

Rendered all three SVGs and examined their accessibility text, rows, arrows and numeric labels.

| Passage | Occurrences and checks |
| --- | --- |
| EMB-L01, Vaswani §3.4, GPT-2 model.py model and small config | Objective, recaps, introduction, emb-lookup-table.tldr, explain “A table with one row per token”, “The embedding table”, “A sentence becomes a grid”, worked 1–4 and summary 1–2. IDs index rows; the numerical ordering is conventional. With the lesson's one-based vocabulary, IDs (4,1,3) return (3,1),(2,1),(0,2). The graphic highlights row 1 for cat. Four rows times two columns means eight learned entries. The repeated “the” reads the same row before adding context. GPT-2 small has 50,257×768=38,597,376 token-embedding parameters. [Transformer](https://arxiv.org/pdf/1706.03762v7#page=6) · [Implementation](https://raw.githubusercontent.com/openai/gpt-2/master/src/model.py) · [Config](https://huggingface.co/openai-community/gpt2/raw/main/config.json) |
| EMB-L02, embedding lookup as row selection | emb-onehot-product.tldr, explain “Picking out a row with zeros and a one”, “Vectors with a single 1” and “Lookup in practice”, worked 1–5, SVG 2 and summary 3. Matrix multiplication gives (uE)_j=Σ_i u_i E_ij, which selects E_kj when only u_k=1. The graphic demonstrates cat (2,1); the worked example independently selects sat (0,2). Different one-hot rows have dot zero and squared distance two. Gathering the same row avoids a dense N×d computation and still has a derivative with respect to that row. [GPT-2 token gather](https://raw.githubusercontent.com/openai/gpt-2/master/src/model.py) |
| EMB-L03, Mikolov et al. §§1–3 and Vaswani §3.2.3 | emb-learned-similar.tldr, explain “Where the numbers come from”, “One vector per token, whatever the context” and “Comparing two embeddings”, worked 1–6, SVG 3 and summary 4/Next. Context-prediction objectives can produce related embedding directions, with no pair-specific guarantee. The initial bank lookup is shared across senses; later self-attention uses context. All three toy arrows have norm 5. Dot products for cat/dog, cat/on, dog/on are 24,0,7; dividing by 25 gives .96,0,.28, matching the figure. Cosine requires nonzero lengths. Attention is the next course topic. [Mikolov et al.](https://arxiv.org/pdf/1301.3781#page=3) · [Transformer](https://arxiv.org/pdf/1706.03762v7#page=5) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/embeddings.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. One-hot (0,1,0) times a three-row embedding table selects exactly row 2. Reusing a token ID selects the same input row until context enters.

- Opening L13 (“A tokenizer splits text into small pieces…”) → emb-onehot-product, L104 (“A language model does most of its work by multiplying matrices,…”).
- Opening L15 (“Why do we need it? A token's ID tells the model…”) → emb-learned-similar, L200 (“Cosine similarity measures how closely two nonzero vectors point…”).
- Recap L7, tokenization. A fixed token ID indexes a vocabulary entry. A text of two words can yield more than two subword tokens, depending on the vocabulary and algorithm. [Prerequisite lesson](../../../content/lessons/tokenization.yaml).
- Recap L9, matrices. An m×n matrix acts on n components to produce m row dot products. Multiplying a batch by a weight matrix reuses its columns for all examples. [Prerequisite lesson](../../../content/lessons/matrices.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| emb-lookup-table | L21 → L76, L22 → L59, L23 → L82 | L32, The embedding table E with one row per token: ID 1 cat (2, 1), ID 2… (visible labels include ID, 3, E has 4 rows, one per…) |
| emb-onehot-product | L98 → L106, L99 → L179, L100 → L154 | L120, The orange one-hot row u = (1, 0, 0, 0), with one entry each for cat,… (visible labels include cat, 1, u · column 2 = 1·1 + 0·3…) |
| emb-learned-similar | L192 → L198, L193 → L200, L194 → L234 | L215, Three embeddings drawn as arrows from the origin, each of length 5:… (visible labels include cat (3, 4), cat and dog: dot 24,…, every arrow has length 5) |
