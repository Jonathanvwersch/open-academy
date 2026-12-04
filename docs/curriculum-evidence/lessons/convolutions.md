# Convolutions

[Goodfellow et al., §§9.1–9.3, 9.5](https://www.deeplearningbook.org/contents/convnets.html) distinguishes cross-correlation, shared weights, pooling, channels and stride.

| Passage and checked fields | Verification |
|---|---|
| conv-slide — tldr L21, explain L25, Find a dark-to-bright edge L26, figure/accessible description L35, Add weighted pixels and a bias L89, Count the output rows and columns L103, worked L114 | Unflipped kernel rows (−1,0,1) applied to the step image yield columns 3,3,0 in every output row. This is the cross-correlation convention customary in CNNs. |
| conv-size — tldr L137, explain L142, Add zeros around the image L143, Move more than one pixel L149, figure/accessible description L156, Count the starts that fit L226, worked L249 | With H=32,k=5,p=2,s=2, output length is floor((36−5)/2)+1=16, since the last reachable start is 30. This expression assumes unit dilation. |
| conv-channels — tldr L283, explain L287, Read all the colour channels L288, figure/accessible description L297, Count the shared parameters L376, worked L394 | RGB patch channel sums 3+6+9 plus bias 1 yield 19. Sixteen 3×3×3 filters have 448 total parameters including biases; a dense 3072→16384 map has 50,348,032. |
| conv-pool — tldr L421, explain L425, Stack one layer after another L426, figure/accessible description L433, Keep the strongest nearby response L491, figure/accessible description L504, Limitations L596, worked L599 | Two stride-one 3×3 receptive fields compose to 5×5. A 2×2 max pool over overlapping conv outputs can depend on a 4×4 input area. On the example table, nonoverlapping maxima give [[4,5],[3,6]]. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L634 | conv-slide, conv-size | Starting at padded index zero, the last full kernel fits when its start is at most H+2p−k. Dividing by stride and including the first start gives the stated floor formula. |
| Bullet 2, L635 | conv-channels | One filter contains Cᵢₙk² coefficients and a bias; spatial reuse leaves the count independent of image area. |
| Bullet 3, L636 | conv-pool | Taking the maximum is a fixed operation, so pooling adds no learned parameters. |
| Bullet 4, L637 | conv-pool | Each unit-stride layer extends the receptive-field side by k−1; after L layers it is 1+L(k−1). |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/convolutions.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A two-tap kernel (1,−1) on (3,1,0) yields (2,1) by sliding the same weights across adjacent pairs, under cross-correlation convention.

- Opening L12 (“A convolution slides a small grid of weights…”) → conv-slide, L30 (“Let's use a five-by-five image where every row is (0,0,1,1,1) .…”).
- Opening L14 (“A 224 by 224 RGB photo has 150,528 input…”) → conv-slide, L28 (“A fully connected neuron reads every input. Instead, we'll read…”).
- Opening L16 (“We'll calculate output shapes and weight…”) → conv-pool, L501 (“Pooling combines neighbouring map cells, so each output can…”).
- Recap L6, images-as-tensors. A 2×3 grayscale array has six spatial entries. Adding three color channels makes 18 scalar entries, regardless of whether the channel axis is first or last. [Prerequisite lesson](../../../content/lessons/images-as-tensors.yaml).
- Recap L8, mlp-forward-pass. A dense map from four inputs to three neurons has 12 weights and three biases, independently of how many examples share that layer. [Prerequisite lesson](../../../content/lessons/mlp-forward-pass.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| conv-slide | L22 → L28, L23 → L28, L24 → L91 | L35, Every row of the 5 by 5 image is 0 0 1 1 1. The orange 3 by 3 patch… (visible labels include image x (5 × 5), 1, gives the green cell.) |
| conv-size | L138 → L240, L139 → L147, L140 → L151, L141 → L240 | L156, The same 5 by 5 edge image is padded with one row or column of zeros… (visible labels include Padding adds zeros on…, 0, Each cell contains a…) |
| conv-channels | L284 → L292, L285 → L370, L286 → L395 | L297, A 5 by 5 RGB image has every row 0 0 1 1 1 in red, 0 0 2 2 2 in… (visible labels include Each channel has its own…, 1, The green cell is one…) |
| conv-pool | L422 → L430, L423 → L493, L424 → L594 | L433, Two stride 1 convolutions with no padding turn a 5 by 5 input into a… (visible labels include Two convolutions run in…, filter, can affect the final…); L504, Four copies of the same 4 by 4 image region show the overlapping 3 by… (visible labels include Four map cells read…, A, all four overlapping…) |
