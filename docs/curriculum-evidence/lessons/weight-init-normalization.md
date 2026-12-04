# Weight initialization and normalization

[He et al., §2.2 Eqs. 8–14](https://arxiv.org/pdf/1502.01852) · [Ba et al., §3](https://arxiv.org/pdf/1607.06450) · [Ioffe and Szegedy, §3 Algorithm 1](https://arxiv.org/pdf/1502.03167)

| Passage and checked fields | Verification |
|---|---|
| wi-depth-chain — tldr L22, explain L26, A chain of layers L27, figure/accessible description L34, Growing or shrinking with depth L76, The slopes do the same on the way back L89, worked L96 | Four factors .5 yield .0625 forward, while the first weight receives slope .5³×1=.125. The diagram contrasts 2¹⁰=1024 and .5¹⁰≈.001 for distinct weights initialized equally. |
| wi-init-scale — tldr L140, explain L145, Many inputs at once L146, The rule for the starting size L171, worked L199 | Fan-in 50 gives weight variance .04 and std .2. Under independent centered weights and symmetric preactivations, expected preactivation square 2 becomes expected ReLU square 1. This argument preserves a second moment in expectation. |
| wi-layer-norm — tldr L224, explain L229, Why a good start isn't enough L230, Rescaling four outputs L234, figure/accessible description L248, What layer normalization does L278, worked L309 | Across one example, 4,8,10,12,16 have mean 10 and population std 4, giving −1.5,−.5,0,.5,1.5 before epsilon and affine gain/shift. The figure separately uses 1,7,9,15, mean 8, std 5. |
| wi-batch-norm — tldr L333, explain L337, Rows and columns of a batch L338, figure/accessible description L343, Batch normalization L377, Limitations of batch normalization L383, worked L400 | Across four examples, first channel 1,5,1,5 gives mean 3, std 2 and standardized first value −1. The grid highlights this column and contrasts one example’s row. Training minibatch statistics and evaluation population estimates serve different roles. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
