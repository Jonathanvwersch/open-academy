# Retrieval-augmented generation

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| RAG-L1 | objective, recap, where_this_fits, rag-find-passages.tldr/explain/worked, code, summary | DPR §§3.1–3.2 Eq. 1 defines separately encoded question and preindexed passages scored by dot product. Scaling a passage can affect an unnormalized score. With query (2,1), scores for (3,0) and (1,2) are 6 and 4. The executed code returned the first passage's Runs-page text. The rendered diagram/description show lookup after scoring. The named toy dimensions are hand chosen. [Karpukhin et al., p. 3](https://aclanthology.org/2020.emnlp-main.550.pdf) |
| RAG-L2 | rag-use-passages.tldr/explain/worked, summary | Lewis et al. §2.3 concatenates input and retrieved document for generation. The lesson uses a top-one prompted generator; the original models marginalize over retrieved candidates (§2.1). The second rendered diagram and description feed in actual question and passage text. The worked reply is supported by passage A for the Runs-page instruction; a source identifier alone would not establish support. Retrieval failure or unsupported generation can still yield an incorrect reply. [Lewis et al., pp. 2–3](https://arxiv.org/pdf/2005.11401) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L178 | rag-find-passages | The retriever selects external text at inference time and the generator conditions on it with the question. |
| Bullet 2, L179 | rag-find-passages | Computing each query–passage dot product and sorting the scores yields the toy ranked list. |
| Bullet 3, L180 | rag-use-passages | Supplying passage text, not just its identifier or score, gives the generator evidence it can quote or interpret. |
| Bullet 4, L181 | rag-use-passages | A missing relevant passage and an unsupported answer despite sufficient retrieved evidence locate failures at different steps. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/retrieval-augmented-generation.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Retrieved passages enter the conditioning context. A wrong passage can steer the answer and a correct passage can still be ignored.

- Opening L15 (“Retrieval-augmented generation (RAG) is a…”) → rag-find-passages, L29 (“A retriever searches a collection for passages , or short pieces…”).
- Opening L17 (“Suppose an app moves a button after the model…”) → rag-use-passages, L122 (“In this system, the search score chooses the passage. The model…”).
- Recap L7, dot-product. (1,2)·(3,4)=11. Doubling one vector doubles the dot product. Dividing by both nonzero lengths removes this scale dependence. [Prerequisite lesson](../../../content/lessons/dot-product.yaml).
- Recap L9, prompting. Changing instructions, examples or context changes the conditioned next-token distribution with the deployed weights fixed. [Prerequisite lesson](../../../content/lessons/prompting.yaml).
- Recap L11, embeddings. One-hot (0,1,0) times a three-row embedding table selects exactly row 2. Reusing a token ID selects the same input row until context enters. [Prerequisite lesson](../../../content/lessons/embeddings.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rag-find-passages | L23 → L39, L24 → L33, L25 → L45 | L48, The question is encoded into a query vector. Passage text is encoded… (visible labels include Question, Stored vectors, Look up top passage) |
| rag-use-passages | L114 → L159, L115 → L122, L116 → L154 | L125, The question and the text of passage A both enter the prompt. The… (visible labels include Question, Prompt, Export from the Runs page) |
