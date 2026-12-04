# Autoencoders

[Goodfellow et al., §§14.1, 14.5](https://www.deeplearningbook.org/contents/autoencoders.html) describes undercomplete representation, reconstruction and learned geometry.

| Passage and checked fields | Verification |
|---|---|
| ae-encode-decode — tldr L22, explain L27, A tiny image as one vector L28, Through a narrow middle L41, figure/accessible description L48, The two halves as formulas L69, worked L78 | The linear encoder averages the two pixels in each row; the decoder copies each average into both positions. For a horizontal stripe (.8,.8,.2,.2), reconstruction is exact. |
| ae-reconstruction — tldr L110, explain L114, The input is its own answer L115, Measuring a bad copy L121, figure/accessible description L133, What fits through a narrow middle L168, worked L184 | Row averaging (.8,.4,.2,.2) yields (.6,.2), hence errors −.2,+.2,0,0. Sum of squares .08; averaging across four pixels would give .02. The graphic specifies the sum. |
| ae-sizes — tldr L211, explain L215, From our tiny image to a real one L216, figure/accessible description L221, Counting the parameters L249, A batch of images L266, worked L273 | 784/32=24.5 is a count ratio for coordinates. Untied dense encoder and decoder parameters are 25,120 and 25,872 including biases, total 50,992; coordinate compression alone does not establish file-size savings. |
| ae-latent-space — tldr L303, explain L307, Every image becomes a point L308, figure/accessible description L315, Close points, similar images L353, Predict the next game frame L357, What the latent vector doesn't tell us L361, worked L381 | For the example row-brightness encoding, distances from A to B and C are .1 and .5. Their metric meaning depends on encoder, scaling and training objective. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L404 | ae-encode-decode | If Wₑ is k×n the code has k coordinates and the decoder returns n. Undercomplete means k<n. |
| Bullet 2, L405 | ae-reconstruction | Inputs serve as reconstruction targets. Identical codes must decode identically, so a bottleneck can discard distinctions. |
| Bullet 3, L406 | ae-sizes | The size ratio 784/32=24.5 compares counts only. Counting weight matrix entries plus biases yields kn+k and nk+n. |
| Bullet 4, L407 | ae-latent-space | Invertibly reparameterizing the codes and undoing that transformation in the decoder can retain reconstruction while changing distances. Similar input codes are not guaranteed. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/autoencoders.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For encoder E and decoder D, reconstruction loss compares x with D(E(x)). Coordinates of E(x) alone do not guarantee meaningful features.

- Opening L15 (“An autoencoder is a neural network that learns…”) → ae-encode-decode, L71 (“An autoencoder is a network made of an encoder, which maps an…”).
- Opening L17 (“Many pixels in an image follow the same…”) → ae-reconstruction, L181 (“- 4 numbers: The network has room to store every pixel. It can…”).
- Recap L7, mlp-forward-pass. A dense map from four inputs to three outputs uses twelve weights plus three biases. ReLU acts on each of the resulting three scalar affine scores. [Prerequisite lesson](../../../content/lessons/mlp-forward-pass.yaml).
- Recap L9, images-as-tensors. An unsigned 8-bit pixel admits 256 values, 0 through 255. Dividing by 255 maps both endpoints to 0 and 1. [Prerequisite lesson](../../../content/lessons/images-as-tensors.yaml).
- Recap L11, loss-functions. Residuals +2 and −2 average to zero, while MAE and MSE are 2 and 4. The chosen training loss controls how examples contribute. [Prerequisite lesson](../../../content/lessons/loss-functions.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ae-encode-decode | L23 → L30, L24 → L45, L25 → L77, L26 → L43 | L48, Autoencoder for one 2 by 2 image, read left to right. The flattened… (visible labels include 0.8, 0.8, wide, then narrow, then…) |
| ae-reconstruction | L111 → L166, L112 → L196, L113 → L170 | L133, Three 2 by 2 grids. The input image has top row 0.8 and 0.4 and… (visible labels include 0.8, −0.2, differences add to 0,…) |
| ae-sizes | L212 → L279, L213 → L255, L214 → L241 | L221, Bars drawn to scale for the digit autoencoder. The input bar, 784… (visible labels include 784 pixels, input, bar heights to scale:…) |
| ae-latent-space | L304 → L310, L305 → L355, L306 → L380 | L315, Latent space of the stripe autoencoder: across is z1, the top row… (visible labels include 0, 0.1, C is almost even grey) |
