# LSTM and GRU

[Goodfellow et al., ch. 10](https://www.deeplearningbook.org/contents/rnn.html) §§10.8–10.11 describe leaky units, LSTM, GRU and norm clipping.

| Passage and checked fields | Verification |
|---|---|
| lstm-gru-gradient-path — tldr L18, explain L22, A late error and an early state L23, figure/accessible description L30, What repeated multiplication does L41, From state slopes to weight updates L53, worked L62, Clip the gradient for two weights L75 | Two .5 derivatives send output sensitivity 1 to .25. Gradient (3,4) has norm 5, so capping its norm at 1 yields (.6,.8). Clipping cannot restore a vanished signal. |
| lstm-gru-leaky-state — tldr L102, explain L106, A running average with memory L107, figure/accessible description L118, How long a clue lasts L128, When the topic changes L138, worked L141, Python L154 | In a fixed leak example, keeping three quarters of the old state yields .75 then .75×.75−.25=.3125. Code returned .3125. The retention coefficient sets the direct path timescale. |
| lstm-gru-lstm-cell — tldr L166, explain L170, Three gates around one memory L171, What gets stored and shown L181, figure/accessible description L196, The direct route back through the cell L207, worked L210, Python L223 | The LSTM separates stored cell from exposed hidden state. With stated gates the cell becomes .25 and hidden σ(−2)tanh(.25)=.0292, printed .03. The direct cell path is a product of forget gates when other paths are held fixed. |
| lstm-gru-gru-state — tldr L247, explain L251, One state and two gates L252, The share given to the old state L264, figure/accessible description L273, How the two routes differ L284, worked L289, Python L302 | Under the update-gate convention used here, the GRU retains z of the old state, and the complement weights its candidate. Candidate tanh(0)=0 and state .75×.5=.375, verified in code. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
