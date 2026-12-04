# Contrastive learning

[Chen et al., §2.1 Fig. 2 and Algorithm 1](https://arxiv.org/pdf/2002.05709) · [Radford et al., §§2.3–2.5, Fig. 3 and §3.1](https://arxiv.org/pdf/2103.00020)

| Passage and checked fields | Verification |
|---|---|
| cl-pairs — tldr L25, explain L29, Views and pairs L30, Counting pairs in a batch L36, figure/accessible description L41, worked L60 | Two views per source give 2N views. For N=3 each anchor has one positive and 4 negatives after excluding itself. Semantic overlap can make different sources false negatives. |
| cl-similarity — tldr L90, explain L94, From views to vectors L95, The similarity score L101, Temperature L107, figure/accessible description L120, worked L129 | Cosine divides by both nonzero vector norms. For the specified four vectors positives/negatives have .8,0,−.6; temperature .5 gives logits 1.6,0,−1.2 without changing ordering. |
| cl-loss — tldr L152, explain L156, A classification over the batch L157, What the gradient does L167, Temperature again L171, worked L184, Python L197 | Including positive and both negatives in the denominator yields exp(1.6)/(exp(1.6)+1+exp(−1.2))=.792; the negative log is .233. Ran the snippet and obtained .233. |
| cl-clip — tldr L220, explain L224, Two encoders, one space L225, A symmetric loss L231, figure/accessible description L238, Classifying with text L249, worked L254 | CLIP uses symmetric image/text cross-entropy, cosine features, a learned scale initialized at 1/.07 and reported cap 100. Its batch size 32,768 gives 32,767 off-diagonal pairs per anchor. Original §3.1 reports matching supervised ResNet-50 ImageNet accuracy without target labels. For toy scores divided by .05, softmax(6,4,2) assigns dog .867. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
