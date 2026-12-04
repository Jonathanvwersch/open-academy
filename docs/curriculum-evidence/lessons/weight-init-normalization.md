# Weight initialization and normalization

[He et al., §2.2 Eqs. 8–14](https://arxiv.org/pdf/1502.01852) · [Ba et al., §3](https://arxiv.org/pdf/1607.06450) · [Ioffe and Szegedy, §3 Algorithm 1](https://arxiv.org/pdf/1502.03167)

| Passage and checked fields | Verification |
|---|---|
| wi-depth-chain — tldr L22, explain L26, A chain of layers L27, figure/accessible description L34, Growing or shrinking with depth L76, The slopes do the same on the way back L89, worked L96 | Four factors .5 yield .0625 forward, while the first weight receives slope .5³×1=.125. The diagram contrasts 2¹⁰=1024 and .5¹⁰≈.001 for distinct weights initialized equally. |
| wi-init-scale — tldr L140, explain L145, Many inputs at once L146, The rule for the starting size L171, worked L199 | Fan-in 50 gives weight variance .04 and std .2. Under independent centered weights and symmetric preactivations, expected preactivation square 2 becomes expected ReLU square 1. This argument preserves a second moment in expectation. |
| wi-layer-norm — tldr L224, explain L229, Why a good start isn't enough L230, Rescaling four outputs L234, figure/accessible description L248, What layer normalization does L278, worked L309 | Across one example, 4,8,10,12,16 have mean 10 and population std 4, giving −1.5,−.5,0,.5,1.5 before epsilon and affine gain/shift. The figure separately uses 1,7,9,15, mean 8, std 5. |
| wi-batch-norm — tldr L333, explain L337, Rows and columns of a batch L338, figure/accessible description L343, Batch normalization L377, Limitations of batch normalization L383, worked L400 | Across four examples, first channel 1,5,1,5 gives mean 3, std 2 and standardized first value −1. The grid highlights this column and contrasts one example’s row. Training minibatch statistics and evaluation population estimates serve different roles. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L420 | wi-depth-chain | Repeated scalar multiplication yields wᵈ in both forward output per unit input and input derivative. Magnitude shrinks for abs(w)<1 and grows for abs(w)>1. |
| Bullet 2, L421 | wi-init-scale | Independent zero-mean weight cross terms average to zero. For unit-RMS inputs and weight RMS a the surviving diagonal terms give n a², motivating fan-in scaling and the ReLU factor of two. |
| Bullet 3, L422 | wi-layer-norm | Subtracting a per-example mean and dividing by the within-example RMS scale precedes any learned per-feature gain and bias. Positive ε prevents division by zero. |
| Bullet 4, L423 | wi-batch-norm | Batch normalization’s training statistics mix examples for each feature and usual inference uses saved estimates. LayerNorm still uses that example’s feature coordinates at inference. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/weight-init-normalization.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Ten repeated factors of .5 give 1/1024. Products of local derivatives can similarly shrink gradients, while larger factors can amplify them.

- Opening L15 (“Initialization is how we choose a network's…”) → wi-layer-norm, L280 (“Layer normalization , or LayerNorm, rescales one example's layer…”).
- Opening L17 (“Why does that matter? Imagine a chain of layers…”) → wi-depth-chain, L91 (“In the backpropagation lesson, we passed the loss's slope…”).
- Recap L7, backpropagation. For h=wx and L=h², a reverse pass multiplies the arriving slope 2h by local slopes x or w. If w occurs twice its separate contributions add. [Prerequisite lesson](../../../content/lessons/backpropagation.yaml).
- Recap L9, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).
- Recap L11, descriptive-statistics. Centering 1,2,3 at 2 gives −1,0,1. Variance averages their squares under the declared denominator, and the standard deviation is its nonnegative square root. [Prerequisite lesson](../../../content/lessons/descriptive-statistics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| wi-depth-chain | L23 → L115, L24 → L87, L25 → L91 | L34, Three chains of one-neuron layers, each multiplying its input by the… (visible labels include input, weight 1: stays the…, 0.0625) |
| wi-init-scale | L141 → L148, L142 → L148, L143 → L211, L144 → L208 | No embedded SVG |
| wi-layer-norm | L225 → L232, L226 → L280, L227 → L286, L228 → L286 | L248, Top number line from 0 to 16 with the four layer outputs of one… (visible labels include layer outputs h, subtract the mean 8,…, 1.4) |
| wi-batch-norm | L334 → L340, L335 → L385, L336 → L397 | L343, A grid of the outputs of a layer for a batch, with one row per… (visible labels include neuron 1, 1, batch norm: down one…) |
