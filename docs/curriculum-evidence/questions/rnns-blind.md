# Independent answers for rnns

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `rnn-state-basics` — state. Pass hidden state from previous step.
- `rnn-state-why` — earlier. Input and parameters equal; recurrent state changed.
- `rnn-state-template` — 10; h1=3, h2=3×3+1.
- `rnn-state-loop` — max(0, 2*h+x).
- `rnn-state-vector` — 6. h1=(1,2), W h1=(−1,4), h2=ReLU((0,6)).
- `rnn-state-read` — 5. States 1(initial),0,2,5; last minus 0=5.
- `rnn-backward-basics` — uses. Sum gradient contributions at each time the same weight appears.
- `rnn-backward-why` — start. Derivative of w*h0 w.r.t. w has factor h0=0.
- `rnn-backward-template` — 28. h1=2, h2=7; dL/dh2=14 and dh2/dw=2.
- `rnn-backward-block` — 4. States 1→0→2→4; gradient 2(4−3)×2 and earlier inactive path.
- `rnn-backward-loop` — q * states[t - 1].
- `rnn-backward-read` — −10=−2×2−6×1.
- `rnn-distance-basics` — shrink. Each link attenuates magnitude by .5.
- `rnn-distance-why` — product. Each derivative 1 preserves slope.
- `rnn-distance-template` — 81=3×3³.
- `rnn-distance-half` — .5=8×(.5)^4.
- `rnn-distance-truncate` — both. Keep value and detach its gradient history.
- `rnn-distance-variable` — 3=12×2×.25×.5.
- `rnn-review-clipping` — large. Norm clipping limits update magnitude, cannot amplify vanishing gradients.
- `rnn-review-backward-math` — −20. States 2→3→2, both active. dL/dh2=−4; dh2/dw=3+1×2=5.
- `rnn-review-swap` — context. Swapping changes previous state for a given event.
- `rnn-review-distance-math` — 9 from two extra factors of 3.
- `rnn-review-state-code` — 9. States 3→2→9.
- `rnn-review-backward-code` — 0. Backprop from state3 yields 10 at state2, then state2=0 blocks derivative to state1.
- `rnn-explain` — At each step transform previous hidden state plus current input with shared parameters, then apply activation. Unroll over time and use chain rule backwards; sum contributions at all uses of a shared weight. Products of local derivatives along time can shrink or amplify gradients.
- `rnn-recall-state-say` — Use previous hidden state and current input with identical transition parameters over time.
- `rnn-recall-state-contrast` — state. Previous state carries earlier context.
- `rnn-recall-state-formula` — w*h+u*x+b.
- `rnn-recall-backward-say` — Unroll time steps into a graph; apply reverse chain rule and sum contributions from every use of the same weight.
- `rnn-recall-backward-contrast` — reverse. Backpropagate through unrolled message.
- `rnn-recall-backward-formula` — w*q.
- `rnn-recall-distance-say` — Products of local derivative magnitudes along time shrink gradients toward zero or amplify them to large magnitudes.
- `rnn-recall-distance-contrast` — truncate. Detaching at boundary cuts earlier dependencies from this loss.
- `rnn-recall-distance-formula` — g*w^3.
