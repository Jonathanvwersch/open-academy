# Activation functions

[Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §§6.1–6.3 discuss affine composition, nonlinear hidden units and common activations.

| Passage and checked fields | Verification |
|---|---|
| act-stacking-stays-straight — tldr L21, explain L25, Feeding one score into another L26, A straight line stays straight L32, figure/accessible description L45, Putting a bend between the layers L93, worked L106 | Composing affine maps gives 3(2x+1)−4=6x−1. Inserting a ReLU instead yields −4 for x≤−0.5, with the original sloped branch above. The endpoints and bend on the first figure agree. |
| act-relu-sigmoid-tanh — tldr L140, explain L145, Why not use the step? L146, Three curves L150, figure/accessible description L155, The three formulas L180, Where each one is used L192, worked L195 | At z=2 the three outputs are 2, .880797, .964028 for ReLU, sigmoid and tanh. At −2 they are 0, .119203, −.964028; at 0 they are 0,.5,0. Curves are bounded for the latter two. The zero derivative convention for ReLU at its kink is an implementation choice. |
| act-slopes —  | Logistic slope s(1−s) peaks at 1/4 and is .045177 at 3. Nudging from 0 to .1 changes output by .024979. Tanh slope 1−tanh² and sigmoid both approach zero at large absolute scores. A negative ReLU preactivation stops the local gradient. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
