# Backpropagation

[Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §§6.5.2–6.5.5 and [Baydin et al., §§2–3, Tables 2–3](https://jmlr.org/papers/volume18/17-468/17-468.pdf) explain reverse-mode accumulation, reuse of intermediates and its relation to finite differences.

| Passage and checked fields | Verification |
|---|---|
| bp-why-backprop — tldr L24, explain L28, A model with two parameters L29, figure/accessible description L45, What backpropagation does L66, worked L71 | At (w,b)=(1,1), x=2, y=0, the squared loss is 9 and shared prediction adjoint 6 gives parameter gradients 12 and 6. |
| bp-by-hand — tldr L103, explain L107, A network with a ReLU L108, figure/accessible description L122, One backward step at a time L152, The ReLU step L156, When one value feeds two operations L169, worked L172 | For z=2w₁, h=ReLU(z), prediction=w₂h, y=5, w₁=1,w₂=3, loss=1; gradients are 12 and 4. ReLU slope is one here; nonpositive preactivation needs the specified zero convention at equality. |
| bp-arrays — tldr L199, explain L203, One weight, many examples L204, figure/accessible description L222, Adding up the examples L242, ReLU on a whole array L252, worked L257 | For errors 2,4, averaging squares gives 10 and prediction adjoints 2,4. Contributions to dw are 2+8=10; db=2+4=6. Sums over examples follow from shared parameters. |
| bp-checking — tldr L273, explain L277, Measuring a slope directly L278, figure/accessible description L285, Measuring from both sides L307, What a check can't do L327, worked L330 | Central difference (10.24−7.84)/.2=12, exact for this quadratic. A finite step can cross a kink, roundoff dominates very small steps, and agreement at one point cannot verify every input. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L345 | bp-why-backprop | Reverse adjacency order processes dependent slopes before their inputs. A shared subexpression can be evaluated once. |
| Bullet 2, L346 | bp-by-hand | The ReLU derivative mask uses the saved preactivation sign. The chosen zero derivative at exactly zero is a convention. |
| Bullet 3, L347 | bp-arrays | For examples in rows, XᵀG sums each shared-weight contribution across examples. Transposing the weight layout transposes the resulting gradient; bias entries sum G by column. |
| Bullet 4, L348 | bp-checking | Opposite perturbations cancel the leading one-sided error on a smooth loss. A kink can invalidate the comparison. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/backpropagation.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For h=wx and L=h², a reverse pass multiplies the arriving slope 2h by local slopes x or w. If w occurs twice its separate contributions add.

- Opening L17 (“Backpropagation is a way of finding how the…”) → bp-checking, L280 (“Backward code with a mistake still gives a number, so we also…”).
- Opening L19 (“To lower the loss, we can subtract a small…”) → bp-why-backprop, L68 (“Backpropagation is the algorithm that computes the partial…”).
- Recap L7, computational-graphs. Evaluating a product gives a node with local derivative equal to its other operand. Branch contributions add in the reverse pass. [Prerequisite lesson](../../../content/lessons/computational-graphs.yaml).
- Recap L9, mlp-forward-pass. With x=(1,2), w=(2,−1), b=3, the affine score is 3 and ReLU leaves it 3. A batch repeats the layer for each row. [Prerequisite lesson](../../../content/lessons/mlp-forward-pass.yaml).
- Recap L11, loss-functions. Differentiating a mean squared loss gives derivative 2(ŷ_i−y_i)/n for a prediction contributing one of n terms. [Prerequisite lesson](../../../content/lessons/loss-functions.yaml).
- Recap L13, partial-derivatives. For f(u,v)=uv the partial derivatives are v and u. Each derivative holds the other argument fixed. [Prerequisite lesson](../../../content/lessons/partial-derivatives.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| bp-why-backprop | L25 → L68, L26 → L68, L27 → L68 | L45, Computational graph for the prediction 2w plus b. Grey arrows run… (visible labels include w = 1, square, 6 × 1 = 6) |
| bp-by-hand | L104 → L154, L105 → L158, L106 → L186 | L122, A chain of five boxes. Grey arrows run forward from x equals 2, times… (visible labels include x = 2, × w₂ = 3, w₂ gets 4) |
| bp-arrays | L200 → L206, L201 → L244, L202 → L244 | L222, One weight w equals 2 feeds two predictions with grey arrows, 3 for… (visible labels include w = 2, slope 2, 2 + 8 = 10) |
| bp-checking | L274 → L280, L275 → L309, L276 → L329 | L285, The grey curve shows the loss (2w plus 1) squared for w from 0.6 to… (visible labels include 0.9, loss, slope of orange line: 12) |
