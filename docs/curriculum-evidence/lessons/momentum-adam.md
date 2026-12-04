# Momentum and Adam

[Kingma and Ba, §2 Algorithm 1, §3](https://arxiv.org/pdf/1412.6980) gives the two moment estimates and bias corrections.

| Passage and checked fields | Verification |
|---|---|
| mad-remember-slopes — tldr L20, explain L24, Letting several batches influence a move L25, figure/accessible description L32, Keeping part of the old average L45, Responding to a changed direction L59, worked L71 | Under the specified EMA convention with beta .75 the first moments are 1 and −.25 for gradients 4,−4. With step .2, positions go 3→2.8→2.85. |
| mad-scale-moves — tldr L96, explain L100, Remembering gradient sizes too L101, figure/accessible description L127, A separate size for each parameter L140, worked L155 | Gradients 4 and 2 give uncorrected signed moments 1 and .5, squared moments 4 and 1; both raw ratios are .5. These are componentwise second raw moments. |
| mad-correct-start — tldr L177, explain L181, How zero affects the first averages L182, figure/accessible description L198, Removing zero from the average L212, What this correction can fix L236, worked L239 | Two constant gradients 4 give m=1.75,v=7, both divided by 7/16 for corrected m=4,v=16. The correction treats exponential weights lost to initialization. |
| mad-combine-update — tldr L272, explain L276, Calculating one parameter's update L277, figure/accessible description L284, The complete Adam rule L296, A learning rate still matters L314, worked L331 | At t=1, corrected denominator is sqrt(16)+1=5 so w₁=3−.2×4/5=2.84. Epsilon is intentionally large for arithmetic. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L364 | mad-remember-slopes | Unrolling the first moment gives nonnegative geometric weights on signed gradients. Opposite signs offset. |
| Bullet 2, L365 | mad-scale-moves | Squaring before averaging prevents sign cancellation and makes the denominator responsive to each coordinate’s scale. |
| Bullet 3, L366 | mad-correct-start | Starting from zero and constant g gives mₜ=(1−β₁ᵗ)g, explaining the correction. The same reasoning applies to g² and the second moment. |
| Bullet 4, L367 | mad-combine-update | Feeding a corrected estimate back as the next raw moment would apply a different recurrence. Adam’s multiplier η still controls overall update size. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/momentum-adam.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Adam accumulates first and second raw gradient moments. For a constant nonzero gradient g, the bias-corrected moments are g and g².

- Opening L13 (“Momentum is a way of choosing a training update…”) → mad-combine-update, L279 (“We now have a remembered direction and a separate size for each…”).
- Opening L15 (“In minibatch training, one batch may ask us to…”) → mad-scale-moves, L167 (“Parameter A has twice the gradient of B . Its square-root size…”).
- Recap L7, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).
- Recap L9, sgd-minibatch. A batch of two gradients +4 and −2 averages to +1. Updating with its negative direction differs from following either single-example gradient. [Prerequisite lesson](../../../content/lessons/sgd-minibatch.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mad-remember-slopes | L21 → L80, L22 → L53, L23 → L61 | L32, Two batches give blue gradients 4 and minus 4. Starting the average… (visible labels include Blue: gradient · Orange:…, −4, batch 2) |
| mad-scale-moves | L97 → L107, L98 → L114, L99 → L114 | L127, For the first gradient 4, square to get 16, average one quarter of it… (visible labels include gradient = 4, square: 16, average: v = 4, square root: size = 2) |
| mad-correct-start | L178 → L184, L179 → L184, L180 → L226 | L198, With a constant gradient 4 and memory 0.75, raw averages are 1 after… (visible labels include Blue: gradient · Orange:…, 4, update 2) |
| mad-combine-update | L273 → L279, L274 → L310, L275 → L330 | L284, A fresh batch gradient feeds two parallel calculations: update and… (visible labels include fresh batch gradient, update, then correct, scale by eta, then…) |
