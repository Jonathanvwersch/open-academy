# Backpropagation

[Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §§6.5.2–6.5.5 and [Baydin et al., §§2–3, Tables 2–3](https://jmlr.org/papers/volume18/17-468/17-468.pdf) explain reverse-mode accumulation, reuse of intermediates and its relation to finite differences.

| Passage and checked fields | Verification |
|---|---|
| bp-why-backprop — tldr L24, explain L28, A model with two parameters L29, figure/accessible description L45, What backpropagation does L66, worked L71 | At (w,b)=(1,1), x=2, y=0, the squared loss is 9 and shared prediction adjoint 6 gives parameter gradients 12 and 6. |
| bp-by-hand — tldr L103, explain L107, A network with a ReLU L108, figure/accessible description L122, One backward step at a time L152, The ReLU step L156, When one value feeds two operations L169, worked L172 | For z=2w₁, h=ReLU(z), prediction=w₂h, y=5, w₁=1,w₂=3, loss=1; gradients are 12 and 4. ReLU slope is one here; nonpositive preactivation needs the specified zero convention at equality. |
| bp-arrays — tldr L199, explain L203, One weight, many examples L204, figure/accessible description L222, Adding up the examples L242, ReLU on a whole array L252, worked L257 | For errors 2,4, averaging squares gives 10 and prediction adjoints 2,4. Contributions to dw are 2+8=10; db=2+4=6. Sums over examples follow from shared parameters. |
| bp-checking — tldr L273, explain L277, Measuring a slope directly L278, figure/accessible description L285, Measuring from both sides L307, What a check can't do L327, worked L330 | Central difference (10.24−7.84)/.2=12, exact for this quadratic. A finite step can cross a kink, roundoff dominates very small steps, and agreement at one point cannot verify every input. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
