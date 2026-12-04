# Classification softmax

[Goodfellow, Bengio and Courville, §6.2.2, sigmoid and softmax output units](https://www.deeplearningbook.org/contents/mlp.html)

| Passage and checked fields | Verification |
|---|---|
| sm-softmax — tldr L21, explain L25, One score for each class L26, Make them positive, then divide by the total L30, figure/accessible description L44, Only the differences between scores matter L90, worked L110 | Softmax of (2,1,0) is (.66524,.24473,.09003). Subtracting a shared constant preserves the probabilities and shifting by the maximum prevents exponential overflow. |
| sm-cross-entropy — tldr L136, explain L140, The loss looks at the true class L141, Three possible true classes L149, figure/accessible description L158, worked L183 | True dog gives negative log probability ≈1.408. Holding the logits fixed and choosing cat or bird instead gives ≈.408 and 2.408. |
| sm-gradient — tldr L207, explain L211, Which way should each score move? L212, Every score moves L239, From scores to weights L249, worked L252 | The logit gradient is p−onehot(dog), sums to zero, and equals (.66524,−.75527,.09003). A negative-gradient step raises the dog score. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L282 | sm-softmax | A shared shift multiplies every numerator and denominator by the same factor, leaving probabilities invariant. |
| Bullet 2, L283 | sm-cross-entropy | Reducing the true-class probability by a factor of two adds ln 2 to loss. |
| Bullet 3, L284 | sm-gradient | For the dog example, subtracting one from its probability makes its gradient negative, and downhill increases its logit. |
| Bullet 4, L285 | sm-softmax, sm-cross-entropy | Dividing both terms of binary softmax by the other class exponential gives sigmoid of the logit difference and the binary log loss. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/classification-softmax.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Scores (0,0) give (.5,.5). Adding the same shift cancels in normalization. The correct-class cross-entropy is −log p_y.

- Opening L13 (“Softmax maps a vector of finite class scores to…”) → sm-gradient, L214 (“Write the probabilities as a vector p and the true label as a…”).
- Opening L15 (“Why? Logistic regression answers yes-or-no…”) → sm-cross-entropy, L184 (“Let's work out the loss if the image shows a dog, using the…”).
- Recap L7, logistic-regression. Sigmoid(0)=.5 and sigmoid(ln 3)=.75. Its probability rises with the scalar score, with finite real input yielding strictly between 0 and 1. [Prerequisite lesson](../../../content/lessons/logistic-regression.yaml).
- Recap L9, information-theory. For a known class with predicted probability 1/4, its log loss is ln 4 nats or 2 bits. Cross-entropy averages these surprises according to the target distribution. [Prerequisite lesson](../../../content/lessons/information-theory.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| sm-softmax | L22 → L36, L23 → L113, L24 → L122 | L44, Softmax in two moves for a cat, a dog and a bird. Left, the blue… (visible labels include Scores, 1, ÷ total) |
| sm-cross-entropy | L137 → L186, L138 → L143, L139 → L155 | L158, The red curve is the loss, minus the natural log of the probability… (visible labels include cat: 0.665, loss 0.41, 3, loss = minus ln of that…) |
| sm-gradient | L208 → L214, L209 → L255, L210 → L253 | No embedded SVG |
