# Momentum and Adam

[Kingma and Ba, §2 Algorithm 1, §3](https://arxiv.org/pdf/1412.6980) gives the two moment estimates and bias corrections.

| Passage and checked fields | Verification |
|---|---|
| mad-remember-slopes — tldr L20, explain L24, Letting several batches influence a move L25, figure/accessible description L32, Keeping part of the old average L45, Responding to a changed direction L59, worked L71 | Under the specified EMA convention with beta .75 the first moments are 1 and −.25 for gradients 4,−4. With step .2, positions go 3→2.8→2.85. |
| mad-scale-moves — tldr L96, explain L100, Remembering gradient sizes too L101, figure/accessible description L127, A separate size for each parameter L140, worked L155 | Gradients 4 and 2 give uncorrected signed moments 1 and .5, squared moments 4 and 1; both raw ratios are .5. These are componentwise second raw moments. |
| mad-correct-start — tldr L177, explain L181, How zero affects the first averages L182, figure/accessible description L198, Removing zero from the average L212, What this correction can fix L236, worked L239 | Two constant gradients 4 give m=1.75,v=7, both divided by 7/16 for corrected m=4,v=16. The correction treats exponential weights lost to initialization. |
| mad-combine-update — tldr L272, explain L276, Calculating one parameter's update L277, figure/accessible description L284, The complete Adam rule L296, A learning rate still matters L314, worked L331 | At t=1, corrected denominator is sqrt(16)+1=5 so w₁=3−.2×4/5=2.84. Epsilon is intentionally large for arithmetic. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
