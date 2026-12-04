# Recurrent networks

[Goodfellow et al., ch. 10](https://www.deeplearningbook.org/contents/rnn.html) §§10.1–10.2, 10.7 describe parameter sharing, unrolling and backpropagation through time.

| Passage and checked fields | Verification |
|---|---|
| rnns-state — tldr L20, explain L24, Update the state one input at a time L25, figure/accessible description L34, Write the state update L52, worked L63, Python L82 | Shared scalar recurrence h=ReLU(2h_prev+x), initial 0, maps inputs 1,1,0 to states 1,3,6. The executable trace returned [0,1,3,6]. Shared weights across steps do not imply equal hidden states. |
| rnns-backward — tldr L106, explain L110, Follow the loss back through time L111, figure/accessible description L118, Compute slopes and weight contributions L128, worked L141, Python L170 | Loss (6−5)² gives terminal slope 2. Positive preactivations pass slopes 2,4,8. Shared-weight contributions 2×3+4×1+8×0=10. Code returned 10. |
| rnns-distance — tldr L198, explain L203, See how loss slopes change with distance L204, figure/accessible description L211, Limitations L229, worked L234 | From h₄ to h₁ there are three recurrent links. With all ReLUs active, sensitivity is w³; an inactive link can block it. Matrix recurrence replaces these scalar factors by Jacobian products. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
