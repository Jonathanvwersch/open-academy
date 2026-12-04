# Gradient descent

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| gd-downhill-update — tldr L23, explain L28, The update rule L29, Walking downhill L37, One step on a bowl L43, figure/accessible description L50, worked L78 | Subtracting .1(3,4) takes (1.5,1) to (1.2,.6), reducing the height from 4.25 to 2.16. |
| gd-step-size — tldr L107, explain L112, Why the learning rate matters L113, Three learning rates on one curve L117, figure/accessible description L131, Which rates reduce the loss? L180, Reading the loss curve L219, worked L224 | For w², each update multiplies w by 1−2η. A rate .75 alternates sign while halving magnitude, whereas 1.25 increases it. |
| gd-price-gradients — tldr L253, explain L258, Where the slopes come from L259, One model, one example L263, figure/accessible description L278, The slope of each weight L306, worked L333 | For error −4 and input 2, slopes are −16 and −8. Step .05 gives w=1.8,b=1.4 and loss 4. |
| gd-training-loop — tldr L367, explain L372, Repeating the step L373, figure/accessible description L378, Work out the slopes again every pass L406, When to stop L410, Getting stuck in a dip L414, figure/accessible description L419, worked L440, Python L467, Find the weight slopes for a batch L481 | Repeated scalar code prints 16,4,1,.25. The independent batch derivative 2Xᵀr/n=(−14,−8) reduces MSE from 10 to 2.825. Nonconvex examples can reach a local minimum. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
