# MLP forward pass

[Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §§6.1–6.3, affine/ReLU example, output and hidden units.

| Passage and checked fields | Verification |
|---|---|
| mlp-layer-of-neurons — tldr L20, explain L24, Two neurons read the same inputs L25, figure/accessible description L32, One row of weights per neuron L46, worked L58 | Two dot products at (2,1) give scores 2 and −1; applying ReLU produces (2,0). Each output has its own bias and one weight per input. |
| mlp-two-layers — tldr L91, explain L95, The outputs become the next inputs L96, figure/accessible description L105, Choosing the output range L139, worked L142 | Weights (3,2), bias 1 map (2,0) to 7. This output is unbounded; choosing a sigmoid changes its range. A nonlinear hidden layer permits non-affine maps but does not force every fitted function to be nonlinear. |
| mlp-shapes — tldr L175, explain L180, Several inputs travel together L181, figure/accessible description L188, Why we transpose the weights L204, Count the weights and biases L238, worked L245 | With examples in rows and output neurons in rows of W, XWᵀ+b broadcasts one bias per output. The worked hidden rows (2,0),(2,1),(0,1) give predictions 7,9,3. Parameter count (2×2+2)+(1×2+1)=9. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L282 | mlp-layer-of-neurons | Neuron i uses row i of W and entry i of b. Choosing identity activation leaves its score unchanged. |
| Bullet 2, L283 | mlp-two-layers | The second layer receives the first layer’s activations, so hidden values are intermediate and example-dependent. |
| Bullet 3, L284 | mlp-shapes | With row examples XWᵀ has shape B×dout; the bias adds once per output feature per row. |
| Bullet 4, L285 | mlp-shapes | A din→dout layer has din·dout weights and dout biases. Changing batch size adds no parameters. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/mlp-forward-pass.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With x=(1,2), w=(2,−1), b=3, the affine score is 3 and ReLU leaves it 3. A batch repeats the layer for each row.

- Opening L13 (“A forward pass is the calculation that turns a…”) → mlp-two-layers, L120 (“A forward pass runs these layers in order. Write \hat y for the…”).
- Opening L15 (“We'll use two measurements of a house to…”) → mlp-layer-of-neurons, L73 (“The layer gives two outputs from the same inputs. With the same…”).
- Recap L7, activation-functions. For z=−2,0,3 the ReLU output is 0,0,3. Away from zero its slope is 0 or 1 respectively. [Prerequisite lesson](../../../content/lessons/activation-functions.yaml).
- Recap L9, matrices. An m×n matrix acts on n components to produce m row dot products. Multiplying a batch by a weight matrix reuses its columns for all examples. [Prerequisite lesson](../../../content/lessons/matrices.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mlp-layer-of-neurons | L21 → L73, L22 → L67, L23 → L48 | L32, Input (2,1) feeds two neurons. Blue uses weights (1,1), bias minus 1,… (visible labels include input x = (2,1), score 2 → ReLU → output 2, score −1 → ReLU → output…) |
| mlp-two-layers | L92 → L128, L93 → L156, L94 → L120 | L105, Input (2,1) passes through layer 1 and ReLU to hidden values (2,0).… (visible labels include input (2,1), layer 1, no activation) |
| mlp-shapes | L176 → L183, L177 → L248, L178 → L271, L179 → L244 | L188, Three example rows: X has rows (2,1), (1,2), (0,1), shape 3 by 2.… (visible labels include X: 3×2, 2, one example per row…) |
