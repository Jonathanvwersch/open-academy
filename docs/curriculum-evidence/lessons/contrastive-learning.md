# Contrastive learning

[Chen et al., §2.1 Fig. 2 and Algorithm 1](https://arxiv.org/pdf/2002.05709) · [Radford et al., §§2.3–2.5, Fig. 3 and §3.1](https://arxiv.org/pdf/2103.00020)

| Passage and checked fields | Verification |
|---|---|
| cl-pairs — tldr L25, explain L29, Views and pairs L30, Counting pairs in a batch L36, figure/accessible description L41, worked L60 | Two views per source give 2N views. For N=3 each anchor has one positive and 4 negatives after excluding itself. Semantic overlap can make different sources false negatives. |
| cl-similarity — tldr L90, explain L94, From views to vectors L95, The similarity score L101, Temperature L107, figure/accessible description L120, worked L129 | Cosine divides by both nonzero vector norms. For the specified four vectors positives/negatives have .8,0,−.6; temperature .5 gives logits 1.6,0,−1.2 without changing ordering. |
| cl-loss — tldr L152, explain L156, A classification over the batch L157, What the gradient does L167, Temperature again L171, worked L184, Python L197 | Including positive and both negatives in the denominator yields exp(1.6)/(exp(1.6)+1+exp(−1.2))=.792; the negative log is .233. Ran the snippet and obtained .233. |
| cl-clip — tldr L220, explain L224, Two encoders, one space L225, A symmetric loss L231, figure/accessible description L238, Classifying with text L249, worked L254 | CLIP uses symmetric image/text cross-entropy, cosine features, a learned scale initialized at 1/.07 and reported cap 100. Its batch size 32,768 gives 32,767 off-diagonal pairs per anchor. Original §3.1 reports matching supervised ResNet-50 ImageNet accuracy without target labels. For toy scores divided by .05, softmax(6,4,2) assigns dog .867. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L276 | cl-pairs | Matched views provide self-generated targets; negatives contrast their representations in the batch. |
| Bullet 2, L277 | cl-pairs | An anchor excludes itself and its partner from 2N views, leaving 2N−2 negatives. The augmentation finding concerns the tested image data. |
| Bullet 3, L278 | cl-similarity, cl-loss | The denominator includes the positive and excludes self-comparison. Temperature rescales the cosine logits before normalization. |
| Bullet 4, L279 | cl-clip | The diagonal of an N×N similarity matrix contains N matched pairs. Row and column losses score opposite retrieval directions; class-name prompts enable zero-shot scoring. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/contrastive-learning.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. When two augmented views form a positive pair, increasing their logit relative to the competing logits lowers its softmax cross-entropy. Pair definitions matter for the learned representation.

- Opening L15 (“Self-supervised learning trains a network on a…”) → cl-pairs, L59 (“SimCLR can learn from unlabelled photos, just as an image…”).
- Opening L17 (“Contrastive learning trains an encoder so that…”) → cl-clip, L227 (“CLIP, which stands for Contrastive Language–Image Pre-training,…”).
- Opening L19 (“SimCLR trained an encoder on 1.28 million…”) → cl-clip, L251 (“After training on image and caption pairs, CLIP can classify…”).
- Recap L7, autoencoders. For encoder E and decoder D, reconstruction loss compares x with D(E(x)). Coordinates of E(x) alone do not guarantee meaningful features. [Prerequisite lesson](../../../content/lessons/autoencoders.yaml).
- Recap L9, dot-product. (1,2)·(3,4)=11. Doubling one vector doubles the dot product. Dividing by both nonzero lengths removes this scale dependence. [Prerequisite lesson](../../../content/lessons/dot-product.yaml).
- Recap L11, classification-softmax. Scores (0,0) give (.5,.5). Adding the same shift cancels in normalization. The correct-class cross-entropy is −log p_y. [Prerequisite lesson](../../../content/lessons/classification-softmax.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| cl-pairs | L26 → L32, L27 → L32, L28 → L38 | L41, Two photos, A and B, each split into two views by random… (visible labels include photo A, B2, (from A1)) |
| cl-similarity | L91 → L97, L92 → L103, L93 → L109 | L120, Four vectors drawn from one origin. The anchor z1 = (2, 0) points… (visible labels include anchor z1 = (2, 0), z2 = (4, 3), sim 0.8, z3 = (0, 1), sim 0, z4 = (−3, 4), sim −0.6) |
| cl-loss | L153 → L159, L154 → L161, L155 → L169 | No embedded SVG |
| cl-clip | L221 → L227, L222 → L229, L223 → L255 | L238, A 3 by 3 grid of cosine similarities. Rows are images I1, I2 and I3;… (visible labels include T1, I2, grey: negatives) |
