# Autoencoders

[Goodfellow et al., §§14.1, 14.5](https://www.deeplearningbook.org/contents/autoencoders.html) describes undercomplete representation, reconstruction and learned geometry.

| Passage and checked fields | Verification |
|---|---|
| ae-encode-decode — tldr L22, explain L27, A tiny image as one vector L28, Through a narrow middle L41, figure/accessible description L48, The two halves as formulas L69, worked L78 | The linear encoder averages the two pixels in each row; the decoder copies each average into both positions. For a horizontal stripe (.8,.8,.2,.2), reconstruction is exact. |
| ae-reconstruction — tldr L110, explain L114, The input is its own answer L115, Measuring a bad copy L121, figure/accessible description L133, What fits through a narrow middle L168, worked L184 | Row averaging (.8,.4,.2,.2) yields (.6,.2), hence errors −.2,+.2,0,0. Sum of squares .08; averaging across four pixels would give .02. The graphic specifies the sum. |
| ae-sizes — tldr L211, explain L215, From our tiny image to a real one L216, figure/accessible description L221, Counting the parameters L249, A batch of images L266, worked L273 | 784/32=24.5 is a count ratio for coordinates. Untied dense encoder and decoder parameters are 25,120 and 25,872 including biases, total 50,992; coordinate compression alone does not establish file-size savings. |
| ae-latent-space — tldr L303, explain L307, Every image becomes a point L308, figure/accessible description L315, Close points, similar images L353, Predict the next game frame L357, What the latent vector doesn't tell us L361, worked L381 | For the example row-brightness encoding, distances from A to B and C are .1 and .5. Their metric meaning depends on encoder, scaling and training objective. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
