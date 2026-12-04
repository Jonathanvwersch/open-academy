# Classification softmax

[Goodfellow, Bengio and Courville, §6.2.2, sigmoid and softmax output units](https://www.deeplearningbook.org/contents/mlp.html)

| Passage and checked fields | Verification |
|---|---|
| sm-softmax — tldr L21, explain L25, One score for each class L26, Make them positive, then divide by the total L30, figure/accessible description L44, Only the differences between scores matter L90, worked L110 | Softmax of (2,1,0) is (.66524,.24473,.09003). Subtracting a shared constant preserves the probabilities and shifting by the maximum prevents exponential overflow. |
| sm-cross-entropy — tldr L136, explain L140, The loss looks at the true class L141, Three possible true classes L149, figure/accessible description L158, worked L183 | True dog gives negative log probability ≈1.408. Holding the logits fixed and choosing cat or bird instead gives ≈.408 and 2.408. |
| sm-gradient — tldr L207, explain L211, Which way should each score move? L212, Every score moves L239, From scores to weights L249, worked L252 | The logit gradient is p−onehot(dog), sums to zero, and equals (.66524,−.75527,.09003). A negative-gradient step raises the dog score. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
