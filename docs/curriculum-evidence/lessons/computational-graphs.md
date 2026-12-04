# Computational graphs

[Baydin et al., §§2–3, Tables 2–3](https://jmlr.org/papers/volume18/17-468/17-468.pdf) and [Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §6.5.1 cover elementary operations, forward values and chain-rule accumulation.

| Passage and checked fields | Verification |
|---|---|
| cg-drawing-graphs — tldr L18, explain L22, From a formula to a picture L23, figure/accessible description L32, Arrows tell us the order L50, worked L69 | The graph for (wx−t)² evaluates multiplication, subtraction, square in dependency order. With (2,3,5) its intermediates are 6,1 and 1. |
| cg-local-derivatives — tldr L93, explain L97, Look at one operation L98, figure/accessible description L115, Rules for the small operations L134, worked L158 | Changing w by .1 changes wx by .3 at fixed x=3. The two inputs to subtraction have local derivatives 1,−1; the square has derivative 2e, which depends on the saved value. |
| cg-chaining-paths — tldr L184, explain L188, One number changes two sums L189, figure/accessible description L217, Add the two contributions to the slope L239, worked L252 | For (x+y)(y+z) at (1,2,4), two paths from y contribute 6 and 3, summing to 9. For the prediction example the gradient in (w,x,t) order is (6,4,−2). Drawing and labels indicate the same split. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
