# PyTorch basics

[PyTorch optimization tutorial, Optimization Loop, Loss Function, Optimizer and Full Implementation](https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html). Ran all four embedded plain-Python teaching analogues.

| Passage and checked fields | Verification |
|---|---|
| ptb-tensors — tldr L20, explain L24, Organizing a dataset into rows and columns L25, figure/accessible description L32, Nesting decides the shape L49, worked L60, Python L70 | Two one-feature examples make shape (2,1); two scalar targets in a flat sequence have shape (2,). The snippet printed (2,1), float and [3.0,5.0]. Array rank and element type are separate. |
| ptb-linear — tldr L98, explain L102, Separating parameters from data L103, figure/accessible description L108, What the input and output sizes set L125, worked L132, Python L139 | An affine 1→1 layer with w=2,b=1 returns 3 and 5 for x=1 and 2. The example uses a flat prediction per scalar target; actual Linear preserves its output dimension. |
| ptb-loss-optimizer — tldr L164, explain L168, Starting from a wrong guess L169, figure/accessible description L180, Computing gradients and updating parameters L200, worked L211, Python L231 | Starting at (1,0) makes residuals −2,−3, giving MSE 6.5 and gradients −8 and −5. A simultaneous step with η=.1 gives (1.8,.5) and loss .65. Running the code reproduced these values. |
| ptb-training-loop — tldr L267, explain L271, Repeating the five stages L272, Watching the loss fall L284, figure/accessible description L289, Two common bugs and evaluation mode L310, worked L317, Python L328 | The loop printed losses 6.5,.65,.07 (rounded), then rounded final loss 0, w=2, b=1. Real autograd accumulates gradients by default; clearing them, backward and optimizer update perform distinct operations. Evaluation mode controls layer behavior and disabling gradients controls recording. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
