# Automatic differentiation

[Baydin et al., §§2–3, Tables 2–3](https://jmlr.org/papers/volume18/17-468/17-468.pdf) distinguishes an evaluation trace, tangent propagation and adjoint accumulation.

| Passage and checked fields | Verification |
|---|---|
| ad-recording — tldr L18, explain L22, One calculation, three small operations L23, What gets written down L37, figure/accessible description L42, Choosing what to track L47, worked L52 | At w=2, x=3, y=4, the recorded multiply/subtract/square gives 6,2,4. Tracking w alone still requires values of constants used by local derivatives. |
| ad-reverse — tldr L70, explain L74, Walking the record backward L75, figure/accessible description L91, What a reverse-mode backward pass does L105, worked L112, Python L129 | Reverse seed 1 passes through factors 4,1,3 to produce 12. Ran the included plain-Python accumulation: 12 then 24 without reset, followed by gradient 0 and unchanged parameter 2. The toy does not require reusing a freed framework graph. |
| ad-modes — tldr L170, explain L174, Two directions for one chain rule L175, Going forward, one input at a time L181, figure/accessible description L197, Counting the passes L200, worked L213 | For s=uv at (2,3), two unit input tangents give derivatives 3 and 2; one scalar output adjoint yields both. Comparing full Jacobians takes account of number of inputs versus outputs. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
