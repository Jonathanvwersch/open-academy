# Pruning and distillation

[Han et al., §2](https://arxiv.org/pdf/1506.02626) · [Hinton et al., §2](https://arxiv.org/pdf/1503.02531) · [Sanh et al., §3 and Table 1](https://arxiv.org/pdf/1910.01108)

| Passage and checked fields | Verification |
|---|---|
| prn-magnitude — tldr L24, explain L28, Removing weights by size L29, figure/accessible description L40, Train, prune, retrain L66, worked L71, Python L91 | Removing abs(weight)<.2 keeps 3 of 6. Code reproduced the mask; output (1.25,−.26) becomes (1.3,−.4). Retaining zero entries in a dense array does not by itself save storage or speed. |
| prn-structure — tldr L113, explain L117, Why scattered zeros save nothing L118, Removing whole rows L124, figure/accessible description L129, A fixed pattern in between L186, worked L189, Python L210 | Row magnitude sums 1.2,.4,1.2 select middle neuron for removal and require deleting the next layer’s corresponding input column. Checked code. In 2:4 groups the illustrated encoding stores two 16-bit values and two 2-bit indices. |
| prn-temperature — tldr L230, explain L234, Learning from another model's outputs L235, Temperature L243, figure/accessible description L258, worked L288, Python L307 | Temperature rescales logits before softmax. Code gives probability vectors (.87,.12,.02) and (.67,.24,.09) after rounding at T=1,2; exact probabilities sum to one. A ranking can persist even as the distribution softens. |
| prn-student — tldr L332, explain L336, The distillation loss L337, Why multiply by the temperature squared L345, What runs at inference L353, worked L358 | Cross-entropy uses T-scaled soft targets and unscaled hard labels; the illustrative sum .9×4×.95+.1×.76≈3.50. DistilBERT initialized alternate layers and reported 77.0 versus 79.5 GLUE average (≈97%), with ≈40% fewer parameters. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L389 | prn-magnitude | Under the stated cutoff equality is retained. Retuning can regain some accuracy but guarantees no fixed recovery. |
| Bullet 2, L390 | prn-structure | A dense kernel still multiplies zero coefficients. Removing channels or using a matching sparse kernel can remove actual work. |
| Bullet 3, L391 | prn-temperature | Higher positive T shrinks score differences before softmax, increasing relative probabilities of lower-ranked alternatives. |
| Bullet 4, L392 | prn-student | The stated objective weights soft-target cross-entropy at T by T² and adds ordinary hard-label log loss at T=1. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/pruning-distillation.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Pruning can zero coefficients without changing the bytes read by a dense kernel. Distillation trains a separate student using supervision from a teacher.

- Opening L17 (“Pruning and distillation can give you a smaller…”) → prn-temperature, L237 (“Knowledge distillation trains a model, the student , to match…”).
- Opening L19 (“If a service runs a model for many requests, a…”) → prn-temperature, L237 (“Knowledge distillation trains a model, the student , to match…”).
- Recap L7, inference-metrics. At fixed bandwidth B, cutting compulsory bytes per step from b to b/2 halves the ideal memory time b/B. Other bottlenecks can limit realized gains. [Prerequisite lesson](../../../content/lessons/inference-metrics.yaml).
- Recap L9, classification-softmax. Scores (0,0) give (.5,.5). Adding the same shift cancels in normalization. The correct-class cross-entropy is −log p_y. [Prerequisite lesson](../../../content/lessons/classification-softmax.yaml).
- Recap L11, prefill-decode. With T>0, odds exp((z₁−z₂)/T) approach 1 as T grows and move farther from 1 as T decreases. A positive common temperature preserves logit order. [Prerequisite lesson](../../../content/lessons/prefill-decode.yaml).
- Recap L13, mlp-forward-pass. With x=(1,2), w=(2,−1), b=3, the affine score is 3 and ReLU leaves it 3. A batch repeats the layer for each row. [Prerequisite lesson](../../../content/lessons/mlp-forward-pass.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| prn-magnitude | L25 → L33, L26 → L37, L27 → L68 | L40, One neuron with four input weights 0.8, −0.1, 0.05 and −0.6. With… (visible labels include x₁, w = 0.05, kept ( w ≥ 0.2) in solid…) |
| prn-structure | L114 → L120, L115 → L122, L116 → L188 | L129, Three 4 by 4 weight matrices, each with 8 of 16 weights kept in blue… (visible labels include Unstructured, 2:4, Each matrix keeps 8 of…) |
| prn-temperature | L231 → L237, L232 → L239, L233 → L291 | L258, Bar charts of softmax probabilities for logits 4, 2 and 0 for car,… (visible labels include T = 1, T = 2, logits: car 4, truck 2,…) |
| prn-student | L333 → L339, L334 → L339, L335 → L341 | No embedded SVG |
