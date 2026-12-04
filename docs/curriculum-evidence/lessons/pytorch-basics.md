# PyTorch basics

[PyTorch optimization tutorial, Optimization Loop, Loss Function, Optimizer and Full Implementation](https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html). Ran all four embedded plain-Python teaching analogues.

| Passage and checked fields | Verification |
|---|---|
| ptb-tensors — tldr L20, explain L24, Organizing a dataset into rows and columns L25, figure/accessible description L32, Nesting decides the shape L49, worked L60, Python L70 | Two one-feature examples make shape (2,1); two scalar targets in a flat sequence have shape (2,). The snippet printed (2,1), float and [3.0,5.0]. Array rank and element type are separate. |
| ptb-linear — tldr L98, explain L102, Separating parameters from data L103, figure/accessible description L108, What the input and output sizes set L125, worked L132, Python L139 | An affine 1→1 layer with w=2,b=1 returns 3 and 5 for x=1 and 2. The example uses a flat prediction per scalar target; actual Linear preserves its output dimension. |
| ptb-loss-optimizer — tldr L164, explain L168, Starting from a wrong guess L169, figure/accessible description L180, Computing gradients and updating parameters L200, worked L211, Python L231 | Starting at (1,0) makes residuals −2,−3, giving MSE 6.5 and gradients −8 and −5. A simultaneous step with η=.1 gives (1.8,.5) and loss .65. Running the code reproduced these values. |
| ptb-training-loop — tldr L267, explain L271, Repeating the five stages L272, Watching the loss fall L284, figure/accessible description L289, Two common bugs and evaluation mode L310, worked L317, Python L328 | The loop printed losses 6.5,.65,.07 (rounded), then rounded final loss 0, w=2, b=1. Real autograd accumulates gradients by default; clearing them, backward and optimizer update perform distinct operations. Evaluation mode controls layer behavior and disabling gradients controls recording. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L374 | ptb-tensors | One feature value per column and one example per row establish the matrix layout. Floating point permits fractional features. |
| Bullet 2, L375 | ptb-linear | Each row uses the same w and b; more rows change output count without changing parameter count. |
| Bullet 3, L376 | ptb-loss-optimizer | Forward and backward produce the loss and derivatives; the optimizer is the separate operation that alters the parameters. |
| Bullet 4, L377 | ptb-training-loop | Clearing stored gradients avoids mixing earlier backward passes when a fresh batch gradient is intended. |
| Bullet 5, L378 | ptb-training-loop | Evaluation mode and suppression of gradient recording control different behaviors. The simple linear example has no dropout or running statistics to change. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/pytorch-basics.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A linear forward pass applies one shared affine map per sample. Autodiff fills parameter gradients, and an optimizer update reads them.

- Opening L13 (“A training loop repeats the steps that adjust a…”) → ptb-training-loop, L314 (“Be careful, too, with the loss printed inside the loop: it was…”).
- Opening L15 (“Why write it from scratch in plain Python?…”) → ptb-training-loop, L318 (“Let's run pass 2 by hand from w=1.8 , b=0.5 and \eta=0.1 , then…”).
- Recap L7, autodiff. For y=(wx)² a reverse pass sends 2wx to the product node and 2wx² to w, reproducing direct differentiation. [Prerequisite lesson](../../../content/lessons/autodiff.yaml).
- Recap L9, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ptb-tensors | L21 → L27, L22 → L27, L23 → L59 | L32, Inputs x have shape (2, 1), with rows 1 and 2. The flat target list… (visible labels include inputs x, 1, example 2) |
| ptb-linear | L99 → L105, L100 → L105, L101 → L131 | L108, Inputs 1 and 2 go into one linear model with weight 2 and bias 1,… (visible labels include input, weight 2, bias 1, 5) |
| ptb-loss-optimizer | L165 → L171, L166 → L177, L167 → L206 | L180, One update in three stages. First the loss is 6.5 with weight 1 and… (visible labels include loss = 6.5, weight 1, bias 0…, new loss 0.65) |
| ptb-training-loop | L268 → L279, L269 → L282, L270 → L316 | L289, Green bars of the loss at the start of passes 1, 2 and 3: 6.5, 0.65… (visible labels include 6.5, 3, loss 0.00) |
