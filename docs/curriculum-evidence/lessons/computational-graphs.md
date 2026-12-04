# Computational graphs

[Baydin et al., §§2–3, Tables 2–3](https://jmlr.org/papers/volume18/17-468/17-468.pdf) and [Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §6.5.1 cover elementary operations, forward values and chain-rule accumulation.

| Passage and checked fields | Verification |
|---|---|
| cg-drawing-graphs — tldr L18, explain L22, From a formula to a picture L23, figure/accessible description L32, Arrows tell us the order L50, worked L69 | The graph for (wx−t)² evaluates multiplication, subtraction, square in dependency order. With (2,3,5) its intermediates are 6,1 and 1. |
| cg-local-derivatives — tldr L93, explain L97, Look at one operation L98, figure/accessible description L115, Rules for the small operations L134, worked L158 | Changing w by .1 changes wx by .3 at fixed x=3. The two inputs to subtraction have local derivatives 1,−1; the square has derivative 2e, which depends on the saved value. |
| cg-chaining-paths — tldr L184, explain L188, One number changes two sums L189, figure/accessible description L217, Add the two contributions to the slope L239, worked L252 | For (x+y)(y+z) at (1,2,4), two paths from y contribute 6 and 3, summing to 9. For the prediction example the gradient in (w,x,t) order is (6,4,−2). Drawing and labels indicate the same split. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L274 | cg-drawing-graphs | Topologically ordered evaluation supplies each primitive with its inputs. A dependency cycle has no such simple order. |
| Bullet 2, L275 | cg-local-derivatives | For a square node the derivative 2e depends on its saved input; for addition each incoming derivative is one. |
| Bullet 3, L276 | cg-chaining-paths | If both inputs to multiplication equal x, the two partial paths contribute x+x, giving 2x. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/computational-graphs.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Evaluating a product gives a node with local derivative equal to its other operand. Branch contributions add in the reverse pass.

- Opening L11 (“A computational graph is a diagram of the small…”) → cg-drawing-graphs, L52 (“A computational graph has a node for each input and each simple…”).
- Opening L13 (“The chain rule tells us how to combine rates of…”) → cg-chaining-paths, L251 (“Be careful not to stop after one path from a reused input. That…”).
- Recap L7, chain-rule. If z=wx and L=z² then dL/dw=(2z)x. On two paths contributing to the same output the two partial derivatives add. [Prerequisite lesson](../../../content/lessons/chain-rule.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| cg-drawing-graphs | L19 → L78, L20 → L52, L21 → L29 | L32, w = 2 and x = 3 feed multiplication p = 6. p and t = 5 feed… (visible labels include w, t, L = 1) |
| cg-local-derivatives | L94 → L104, L95 → L104, L96 → L104 | L115, With x fixed at 3, w changes from 2 to 2.1 and multiplication p… (visible labels include w, 3 (fixed), ∂p/∂w = 3) |
| cg-chaining-paths | L185 → L251, L186 → L241, L187 → L241 | L217, x = 1 and y = 2 feed addition a = 3. y and z = 4 feed addition b = 6.… (visible labels include x, a = 3, From y: 6 × 1 + 3 × 1 = 9) |
