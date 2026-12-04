# Quantization methods

[Frantar et al., GPTQ §3 Algorithm 1](https://arxiv.org/pdf/2210.17323) · [Dettmers et al., LLM.int8() §3](https://arxiv.org/pdf/2208.07339)

| Passage and checked fields | Verification |
|---|---|
| qzm-training — tldr L16, explain L20, Converting a trained model L21, Training with rounding L27, figure/accessible description L32, Choose a method and test the converted model L44, worked L47 | PTQ uses a trained model; QAT accounts for rounding during further training. For calibration input (1,2), original .6,.6 gives 1.8. Integer (1,1) gives 3 while (0,1) gives 2, shrinking the squared deviation 1.44→.04 for this input. |
| qzm-groups — tldr L75, explain L79, A scale for each block of weights L80, Choosing the spacing L84, figure/accessible description L95, What extra scales cost L108, worked L111, Python L128 | The whole row scale 1 rounds .25 to 0. Group 2’s scale .25 represents both 1.75 and .25 exactly as codes 7 and 1, confirmed by code. Finer groups add metadata. |
| qzm-split — tldr L152, explain L156, When one large input widens the grid L157, Split the products by feature L163, figure/accessible description L174, Where the split helps L188, worked L191, Python L208 | For (1270,4) a max-based INT8 activation step 10 rounds 4 to zero; separating large feature preserves 2540+4=2544. The paper threshold is 6, while 100 is the toy cutoff. Code confirmed the rounded small coordinate. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
