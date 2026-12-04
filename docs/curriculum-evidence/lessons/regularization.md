# Regularization

[Goodfellow, Bengio and Courville, §§7.1.1–7.1.2, L2 and L1 penalties](https://www.deeplearningbook.org/contents/regularization.html)

| Passage and checked fields | Verification |
|---|---|
| rg-penalty — tldr L23, explain L27, Why large weights are a warning sign L28, The L2 penalty L34, One weight, one example L42, figure/accessible description L57, worked L97 | The derivative of (w−3)²+.5w² is 3w−6, so the minimum moves from 3 to 2 and total loss falls from 4.5 to 3. |
| rg-weight-decay — tldr L149, explain L153, What the penalty does to one update L154, Two updates on our example L174, figure/accessible description L187, worked L220 | At step .1 the update is .7w+.6, with fixed point 2. Starting at zero gives .6,1.02,1.314. The weight-decay equivalence uses ordinary gradient descent. |
| rg-strength — tldr L264, explain L269, Too little, too much L270, Choosing it with validation error L274, Which weights to penalize L280, Other ways to regularize L284, worked L298 | Weights 3,2,1,.5 respectively result from λ=0,.5,2,5. Target weight 2 makes the second the validation winner. |
| rg-l1 — tldr L334, explain L338, The L1 penalty L339, Shrinking towards zero, update by update L349, figure/accessible description L363, worked L414 | At w=0 the L1 subgradient spans [−λ,+λ]. For squared loss centered at .5 the data slope −1 is canceled when λ=2; the optimum is exactly zero. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
