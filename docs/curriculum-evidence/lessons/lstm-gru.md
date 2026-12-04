# LSTM and GRU

[Goodfellow et al., ch. 10](https://www.deeplearningbook.org/contents/rnn.html) §§10.8–10.11 describe leaky units, LSTM, GRU and norm clipping.

| Passage and checked fields | Verification |
|---|---|
| lstm-gru-gradient-path — tldr L18, explain L22, A late error and an early state L23, figure/accessible description L30, What repeated multiplication does L41, From state slopes to weight updates L53, worked L62, Clip the gradient for two weights L75 | Two .5 derivatives send output sensitivity 1 to .25. Gradient (3,4) has norm 5, so capping its norm at 1 yields (.6,.8). Clipping cannot restore a vanished signal. |
| lstm-gru-leaky-state — tldr L102, explain L106, A running average with memory L107, figure/accessible description L118, How long a clue lasts L128, When the topic changes L138, worked L141, Python L154 | In a fixed leak example, keeping three quarters of the old state yields .75 then .75×.75−.25=.3125. Code returned .3125. The retention coefficient sets the direct path timescale. |
| lstm-gru-lstm-cell — tldr L166, explain L170, Three gates around one memory L171, What gets stored and shown L181, figure/accessible description L196, The direct route back through the cell L207, worked L210, Python L223 | The LSTM separates stored cell from exposed hidden state. With stated gates the cell becomes .25 and hidden σ(−2)tanh(.25)=.0292, printed .03. The direct cell path is a product of forget gates when other paths are held fixed. |
| lstm-gru-gru-state — tldr L247, explain L251, One state and two gates L252, The share given to the old state L264, figure/accessible description L273, How the two routes differ L284, worked L289, Python L302 | Under the update-gate convention used here, the GRU retains z of the old state, and the complement weights its candidate. Candidate tanh(0)=0 and state .75×.5=.375, verified in code. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L318 | lstm-gru-gradient-path | A repeated derivative .5 gives .5^T along a path. Gradient norm clipping can cap a large gradient but cannot recover a vanished one. |
| Bullet 2, L319 | lstm-gru-leaky-state | An earlier input’s contribution decays in powers of α. At α near one, old information persists longer. |
| Bullet 3, L320 | lstm-gru-lstm-cell | Direct LSTM cell retention multiplies the old cell by f; the output gate separately scales tanh(c). |
| Bullet 4, L321 | lstm-gru-gru-state | With this update-gate convention z near one retains the old hidden state. The reset gate acts inside the candidate calculation. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/lstm-gru.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. An LSTM cell path retaining a constant forget factor f=.9 contributes .9ⁿ over n steps locally. Choosing f near 1 permits longer retention without guaranteeing it.

- Opening L11 (“A vanishing gradient occurs when loss slopes…”) → lstm-gru-gradient-path, L65 (“1. Find the local slopes. Each update scales the previous state…”).
- Opening L13 (“Think of a classifier that reads a support…”) → lstm-gru-lstm-cell, L173 (“A long short-term memory (LSTM) cell keeps a separate memory c_t…”).
- Recap L7, rnns. A recurrence h_t=f(h_(t−1),x_t) reuses parameters at successive positions. Backpropagation through time sums gradient contributions across uses. [Prerequisite lesson](../../../content/lessons/rnns.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| lstm-gru-gradient-path | L19 → L69, L20 → L69, L21 → L55 | L30, Starting state h0 and input refund feed into h1. State h1 and input… (visible labels include “refund”, h₂, loss slope) |
| lstm-gru-leaky-state | L103 → L140, L104 → L140, L105 → L152 | L118, Multiply the old average by alpha and the new value by one minus… (visible labels include old average, × (1 − α), new average) |
| lstm-gru-lstm-cell | L167 → L175, L168 → L173, L169 → L191 | L196, Multiply the old cell value by forget gate f and the candidate by… (visible labels include old cell, +, hidden state) |
| lstm-gru-gru-state | L248 → L260, L249 → L286, L250 → L256 | L273, The old hidden state splits in two. On the upper route multiply it by… (visible labels include old state, × (1 − z), current input) |
