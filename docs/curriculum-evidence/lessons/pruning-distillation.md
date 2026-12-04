# Pruning and distillation

[Han et al., §2](https://arxiv.org/pdf/1506.02626) · [Hinton et al., §2](https://arxiv.org/pdf/1503.02531) · [Sanh et al., §3 and Table 1](https://arxiv.org/pdf/1910.01108)

| Passage and checked fields | Verification |
|---|---|
| prn-magnitude — tldr L24, explain L28, Removing weights by size L29, figure/accessible description L40, Train, prune, retrain L66, worked L71, Python L91 | Removing abs(weight)<.2 keeps 3 of 6. Code reproduced the mask; output (1.25,−.26) becomes (1.3,−.4). Retaining zero entries in a dense array does not by itself save storage or speed. |
| prn-structure — tldr L113, explain L117, Why scattered zeros save nothing L118, Removing whole rows L124, figure/accessible description L129, A fixed pattern in between L186, worked L189, Python L210 | Row magnitude sums 1.2,.4,1.2 select middle neuron for removal and require deleting the next layer’s corresponding input column. Checked code. In 2:4 groups the illustrated encoding stores two 16-bit values and two 2-bit indices. |
| prn-temperature — tldr L230, explain L234, Learning from another model's outputs L235, Temperature L243, figure/accessible description L258, worked L288, Python L307 | Temperature rescales logits before softmax. Code gives probability vectors (.87,.12,.02) and (.67,.24,.09) after rounding at T=1,2; exact probabilities sum to one. A ranking can persist even as the distribution softens. |
| prn-student — tldr L332, explain L336, The distillation loss L337, Why multiply by the temperature squared L345, What runs at inference L353, worked L358 | Cross-entropy uses T-scaled soft targets and unscaled hard labels; the illustrative sum .9×4×.95+.1×.76≈3.50. DistilBERT initialized alternate layers and reported 77.0 versus 79.5 GLUE average (≈97%), with ≈40% fewer parameters. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
