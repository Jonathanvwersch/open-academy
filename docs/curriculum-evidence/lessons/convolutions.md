# Convolutions

[Goodfellow et al., §§9.1–9.3, 9.5](https://www.deeplearningbook.org/contents/convnets.html) distinguishes cross-correlation, shared weights, pooling, channels and stride.

| Passage and checked fields | Verification |
|---|---|
| conv-slide — tldr L21, explain L25, Find a dark-to-bright edge L26, figure/accessible description L35, Add weighted pixels and a bias L89, Count the output rows and columns L103, worked L114 | Unflipped kernel rows (−1,0,1) applied to the step image yield columns 3,3,0 in every output row. This is the cross-correlation convention customary in CNNs. |
| conv-size — tldr L137, explain L142, Add zeros around the image L143, Move more than one pixel L149, figure/accessible description L156, Count the starts that fit L226, worked L249 | With H=32,k=5,p=2,s=2, output length is floor((36−5)/2)+1=16, since the last reachable start is 30. This expression assumes unit dilation. |
| conv-channels — tldr L283, explain L287, Read all the colour channels L288, figure/accessible description L297, Count the shared parameters L376, worked L394 | RGB patch channel sums 3+6+9 plus bias 1 yield 19. Sixteen 3×3×3 filters have 448 total parameters including biases; a dense 3072→16384 map has 50,348,032. |
| conv-pool — tldr L421, explain L425, Stack one layer after another L426, figure/accessible description L433, Keep the strongest nearby response L491, figure/accessible description L504, Limitations L596, worked L599 | Two stride-one 3×3 receptive fields compose to 5×5. A 2×2 max pool over overlapping conv outputs can depend on a 4×4 input area. On the example table, nonoverlapping maxima give [[4,5],[3,6]]. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
