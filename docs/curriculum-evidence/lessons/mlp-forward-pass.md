# MLP forward pass

[Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §§6.1–6.3, affine/ReLU example, output and hidden units.

| Passage and checked fields | Verification |
|---|---|
| mlp-layer-of-neurons — tldr L20, explain L24, Two neurons read the same inputs L25, figure/accessible description L32, One row of weights per neuron L46, worked L58 | Two dot products at (2,1) give scores 2 and −1; applying ReLU produces (2,0). Each output has its own bias and one weight per input. |
| mlp-two-layers — tldr L91, explain L95, The outputs become the next inputs L96, figure/accessible description L105, Choosing the output range L139, worked L142 | Weights (3,2), bias 1 map (2,0) to 7. This output is unbounded; choosing a sigmoid changes its range. A nonlinear hidden layer permits non-affine maps but does not force every fitted function to be nonlinear. |
| mlp-shapes — tldr L175, explain L180, Several inputs travel together L181, figure/accessible description L188, Why we transpose the weights L204, Count the weights and biases L238, worked L245 | With examples in rows and output neurons in rows of W, XWᵀ+b broadcasts one bias per output. The worked hidden rows (2,0),(2,1),(0,1) give predictions 7,9,3. Parameter count (2×2+2)+(1×2+1)=9. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
