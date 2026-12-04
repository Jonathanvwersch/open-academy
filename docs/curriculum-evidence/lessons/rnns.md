# Recurrent networks

[Goodfellow et al., ch. 10](https://www.deeplearningbook.org/contents/rnn.html) §§10.1–10.2, 10.7 describe parameter sharing, unrolling and backpropagation through time.

| Passage and checked fields | Verification |
|---|---|
| rnns-state — tldr L20, explain L24, Update the state one input at a time L25, figure/accessible description L34, Write the state update L52, worked L63, Python L82 | Shared scalar recurrence h=ReLU(2h_prev+x), initial 0, maps inputs 1,1,0 to states 1,3,6. The executable trace returned [0,1,3,6]. Shared weights across steps do not imply equal hidden states. |
| rnns-backward — tldr L106, explain L110, Follow the loss back through time L111, figure/accessible description L118, Compute slopes and weight contributions L128, worked L141, Python L170 | Loss (6−5)² gives terminal slope 2. Positive preactivations pass slopes 2,4,8. Shared-weight contributions 2×3+4×1+8×0=10. Code returned 10. |
| rnns-distance — tldr L198, explain L203, See how loss slopes change with distance L204, figure/accessible description L211, Limitations L229, worked L234 | From h₄ to h₁ there are three recurrent links. With all ReLUs active, sensitivity is w³; an inactive link can block it. Matrix recurrence replaces these scalar factors by Jacobian products. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L261 | rnns-state | Unrolling repeated updates uses the same W,U,b, so a longer sequence adds computation rather than more copies of the parameters. |
| Bullet 2, L262 | rnns-backward | The shared weight appears in multiple operations; the chain rule sums their time-indexed contributions. |
| Bullet 3, L263 | rnns-distance | In the scalar linear chain the derivative over k recurrent links is wᵏ, so magnitude follows abs(w) relative to one. |
| Bullet 4, L264 | rnns-distance | Clipping bounds a computed norm; truncation drops dependencies across the chunk boundary, changing the resulting gradient. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/rnns.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A recurrence h_t=f(h_(t−1),x_t) reuses parameters at successive positions. Backpropagation through time sums gradient contributions across uses.

- Opening L13 (“A recurrent neural network , or RNN, is a…”) → rnns-state, L27 (“Let's follow the recurrent hidden state , the vector that passes…”).
- Opening L15 (“Suppose you want to predict the next word in a…”) → rnns-state, L27 (“Let's follow the recurrent hidden state , the vector that passes…”).
- Recap L7, mlp-forward-pass. With x=(1,2), w=(2,−1), b=3, the affine score is 3 and ReLU leaves it 3. A batch repeats the layer for each row. [Prerequisite lesson](../../../content/lessons/mlp-forward-pass.yaml).
- Recap L9, backpropagation. For h=wx and L=h², a reverse pass multiplies the arriving slope 2h by local slopes x or w. If w occurs twice its separate contributions add. [Prerequisite lesson](../../../content/lessons/backpropagation.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rnns-state | L21 → L70, L22 → L27, L23 → L31 | L34, The initial state h0 enters the first update. Each input x1, x2 or x3… (visible labels include x₁, h₂, Update) |
| rnns-backward | L107 → L148, L108 → L166, L109 → L113 | L118, Read the arrows from right to left: from loss L to state h3, from h3… (visible labels include Loss L, h₂, Add contributions to w) |
| rnns-distance | L199 → L221, L200 → L249, L201 → L231, L202 → L233 | L211, The backward path from state h4 passes through states h3 and h2 to… (visible labels include h₁, h₄, w) |
