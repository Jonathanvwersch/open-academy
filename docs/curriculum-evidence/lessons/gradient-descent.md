# Gradient descent

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| gd-downhill-update — tldr L23, explain L28, The update rule L29, Walking downhill L37, One step on a bowl L43, figure/accessible description L50, worked L78 | Subtracting .1(3,4) takes (1.5,1) to (1.2,.6), reducing the height from 4.25 to 2.16. |
| gd-step-size — tldr L107, explain L112, Why the learning rate matters L113, Three learning rates on one curve L117, figure/accessible description L131, Which rates reduce the loss? L180, Reading the loss curve L219, worked L224 | For w², each update multiplies w by 1−2η. A rate .75 alternates sign while halving magnitude, whereas 1.25 increases it. |
| gd-price-gradients — tldr L253, explain L258, Where the slopes come from L259, One model, one example L263, figure/accessible description L278, The slope of each weight L306, worked L333 | For error −4 and input 2, slopes are −16 and −8. Step .05 gives w=1.8,b=1.4 and loss 4. |
| gd-training-loop — tldr L367, explain L372, Repeating the step L373, figure/accessible description L378, Work out the slopes again every pass L406, When to stop L410, Getting stuck in a dip L414, figure/accessible description L419, worked L440, Python L467, Find the weight slopes for a batch L481 | Repeated scalar code prints 16,4,1,.25. The independent batch derivative 2Xᵀr/n=(−14,−8) reduces MSE from 10 to 2.825. Nonconvex examples can reach a local minimum. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L510 | gd-downhill-update | On x²+2y², subtracting .1(3,4) lowers loss from 4.25 to 2.16. |
| Bullet 2, L511 | gd-step-size | On w² a step scales w by 1−2η. Its magnitude exceeds one for η>1 and tends to one from below for very small positive η. |
| Bullet 3, L512 | gd-price-gradients | Differentiating e² with e=w·x+b−y gives 2ex and 2e. |
| Bullet 4, L513 | gd-training-loop | Reusing old slopes indefinitely would give a different algorithm. The executed loop recomputes them and records 16,4,1,.25. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/gradient-descent.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero.

- Opening L15 (“Gradient descent tries to find a low point of a…”) → gd-downhill-update, L35 (“Here \mathbf p is the current point and \nabla f(\mathbf p) is…”).
- Opening L17 (“Why do we need it? For a simple curve, or a…”) → gd-training-loop, L439 (“For a linear model trained with squared error, moving in any…”).
- Recap L7, gradients. For f(x,y)=x²+2y² the gradient (2x,4y) collects slopes with the other input fixed. Unit u has directional slope u·∇f. [Prerequisite lesson](../../../content/lessons/gradients.yaml).
- Recap L9, loss-functions. Differentiating (ŷ−y)² gives 2(ŷ−y), negative for an underprediction and positive for an overprediction. [Prerequisite lesson](../../../content/lessons/loss-functions.yaml).
- Recap L11, linear-regression. For w=(2,−1), x=(3,4), b=1, prediction is 3. Writing many x as rows applies this same coefficient vector to every row. [Prerequisite lesson](../../../content/lessons/linear-regression.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| gd-downhill-update | L24 → L41, L25 → L35, L26 → L84, L27 → L39 | L50, Contour map of the bowl x squared plus 2y squared seen from above,… (visible labels include start P = (1.5, 1),…, (1.2, 0.6), height 2.16, y) |
| gd-step-size | L108 → L207, L109 → L221, L110 → L207, L111 → L221 | L131, Three copies of the curve f of w equals w squared, each starting at w… (visible labels include −5, 5, w: 5 → −7.5 → 11.25) |
| gd-price-gradients | L254 → L261, L255 → L342, L256 → L345, L257 → L322 | L278, Input x against output. The grey line is the starting model,… (visible labels include 1, example: x = 2, y = 7, output) |
| gd-training-loop | L368 → L404, L369 → L449, L370 → L483, L371 → L463 | L378, Left: the training loop as four boxes in a cycle, predict, error and… (visible labels include 1. Predict ŷ, 2, loss at the start of…); L419, A loss curve with two dips. Gradient descent starts on the right, its… (visible labels include start, lowest point, never…, loss) |
