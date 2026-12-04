# Automatic differentiation

[Baydin et al., §§2–3, Tables 2–3](https://jmlr.org/papers/volume18/17-468/17-468.pdf) distinguishes an evaluation trace, tangent propagation and adjoint accumulation.

| Passage and checked fields | Verification |
|---|---|
| ad-recording — tldr L18, explain L22, One calculation, three small operations L23, What gets written down L37, figure/accessible description L42, Choosing what to track L47, worked L52 | At w=2, x=3, y=4, the recorded multiply/subtract/square gives 6,2,4. Tracking w alone still requires values of constants used by local derivatives. |
| ad-reverse — tldr L70, explain L74, Walking the record backward L75, figure/accessible description L91, What a reverse-mode backward pass does L105, worked L112, Python L129 | Reverse seed 1 passes through factors 4,1,3 to produce 12. Ran the included plain-Python accumulation: 12 then 24 without reset, followed by gradient 0 and unchanged parameter 2. The toy does not require reusing a freed framework graph. |
| ad-modes — tldr L170, explain L174, Two directions for one chain rule L175, Going forward, one input at a time L181, figure/accessible description L197, Counting the passes L200, worked L213 | For s=uv at (2,3), two unit input tangents give derivatives 3 and 2; one scalar output adjoint yields both. Comparing full Jacobians takes account of number of inputs versus outputs. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L236 | ad-recording | The tape records the path actually executed, sufficient local values and their dependencies. Floating-point arithmetic still rounds. |
| Bullet 2, L237 | ad-reverse | The residual is 2, and the derivative 2×2×3=12. Reuse adds adjoints from each dependent. |
| Bullet 3, L238 | ad-reverse | Running the same backward pass twice with accumulation doubles the stored gradient. A parameter update is a separate operation. |
| Bullet 4, L239 | ad-modes | A forward seed gives one Jacobian–vector product; one reverse scalar seed gives all components of a scalar-output gradient. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/autodiff.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For y=(wx)² a reverse pass sends 2wx to the product node and 2wx² to w, reproducing direct differentiation.

- Opening L11 (“Automatic differentiation computes derivatives…”) → ad-recording, L45 (“This record is called a computation graph (or tape): the values…”).
- Opening L13 (“Why do we need it? In the backpropagation…”) → ad-recording, L25 (“In the backpropagation lesson, we worked out slopes from a…”).
- Recap L7, backpropagation. For h=wx and L=h², a reverse pass multiplies the arriving slope 2h by local slopes x or w. If w occurs twice its separate contributions add. [Prerequisite lesson](../../../content/lessons/backpropagation.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ad-recording | L19 → L39, L20 → L55, L21 → L64 | L42, The forward record. w equals 2 is multiplied by the input x equals 3… (visible labels include × 3, e = 2, forward: each operation…) |
| ad-reverse | L71 → L107, L72 → L107, L73 → L109 | L91, The same record walked backward. The slope of L with respect to… (visible labels include × 3, × 3, backward: slope of L,…) |
| ad-modes | L171 → L177, L172 → L225, L173 → L214 | L197, The product s equals u times v at u equals 2 and v equals 3. On the… (visible labels include Forward mode: 2 passes, Reverse mode: 1 backward…, one pass from s reaches…) |
