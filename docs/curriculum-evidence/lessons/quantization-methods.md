# Quantization methods

[Frantar et al., GPTQ §3 Algorithm 1](https://arxiv.org/pdf/2210.17323) · [Dettmers et al., LLM.int8() §3](https://arxiv.org/pdf/2208.07339)

| Passage and checked fields | Verification |
|---|---|
| qzm-training — tldr L16, explain L20, Converting a trained model L21, Training with rounding L27, figure/accessible description L32, Choose a method and test the converted model L44, worked L47 | PTQ uses a trained model; QAT accounts for rounding during further training. For calibration input (1,2), original .6,.6 gives 1.8. Integer (1,1) gives 3 while (0,1) gives 2, shrinking the squared deviation 1.44→.04 for this input. |
| qzm-groups — tldr L75, explain L79, A scale for each block of weights L80, Choosing the spacing L84, figure/accessible description L95, What extra scales cost L108, worked L111, Python L128 | The whole row scale 1 rounds .25 to 0. Group 2’s scale .25 represents both 1.75 and .25 exactly as codes 7 and 1, confirmed by code. Finer groups add metadata. |
| qzm-split — tldr L152, explain L156, When one large input widens the grid L157, Split the products by feature L163, figure/accessible description L174, Where the split helps L188, worked L191, Python L208 | For (1270,4) a max-based INT8 activation step 10 rounds 4 to zero; separating large feature preserves 2540+4=2544. The paper threshold is 6, while 100 is the toy cutoff. Code confirmed the rounded small coordinate. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L229 | qzm-training | The defining difference is whether quantization effects are included during training or weights are converted afterwards. |
| Bullet 2, L230 | qzm-training | On calibration activations GPTQ seeks to limit layer-output discrepancy, which can favor a different rounded vector from independent nearest rounding. |
| Bullet 3, L231 | qzm-groups | With largest magnitude a, using scale a/7 makes ±a reach codes ±7. Smaller groups require additional scales. |
| Bullet 4, L232 | qzm-split | Splitting the feature-axis matrix product and adding the two partial sums preserves the original algebra. LLM.int8() handles marked outlier feature contributions separately. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/quantization-methods.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Rounding x/s to one of a fixed set of integer levels reconstructs sw. Extreme outliers can enlarge a per-tensor scale and worsen resolution near zero.

- Opening L11 (“A model quantisation method specifies how to…”) → qzm-training, L62 (“We chose an order and cancelled the change on one input to…”).
- Recap L7, quantization. With scale .5 and zero point 0, level 3 reconstructs 1.5. Rounding and clipping cause representation error; storage comparisons must account for metadata. [Prerequisite lesson](../../../content/lessons/quantization.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| qzm-training | L17 → L23, L18 → L46, L19 → L46 | L32, PTQ trains the model, then converts and tests it. QAT includes… (visible labels include PTQ, Train with simulated, Convert and test) |
| qzm-groups | L76 → L123, L77 → L82, L78 → L90 | L95, A row of weights 7, 2, 1.75 and 0.25 is shown twice. One scale of 1… (visible labels include One scale: 1, First scale: 1, 0.25) |
| qzm-split | L153 → L161, L154 → L165, L155 → L200 | L174, With a threshold of 100, activation 1270 and weight 2 go to the FP16… (visible labels include Activation 1270, weight 2, Activation 4, weight 1, Add the two contributions) |
