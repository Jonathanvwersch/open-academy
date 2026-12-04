# Answer-field review for rnns

The field paths below are relative to each exercise ID in `content/exercises/rnns.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](rnns-blind.md).

- `rnn-state-basics` · `options[state,input,bias], solution` — The hidden state persists; the new input is read at each step while the bias is a fixed shared parameter.
- `rnn-state-why` · `options[earlier,weight,bias], solution` — h0=0 then h1=1, hence equal observations yield different weighted state contributions with unchanged w=2 and b=0.
- `rnn-state-template` · `params, answer_expr, tolerance, solution` — All scores positive so h1=x,h2=wx+1=10 at seed.
- `rnn-state-loop` · `accept, solution` — The keyed max variants use zero first and the 2h term before x. States for [3,−1,0] are 3,5,10.
- `rnn-state-vector` · `answer, tolerance, solution` — After (1,2), W's second row yields 2×1+2=4; add input coordinate 2 for 6.
- `rnn-state-read` · `answer, tolerance, solution` — Computed history [1,0,2,5] gives history[-1]−history[1]=5.
- `rnn-backward-basics` · `options[uses,states,weights], solution` — Each appearance of a shared parameter contributes its own partial to the total. Simply summing state adjoints omits local weight derivatives.
- `rnn-backward-why` · `options[start,score,late], solution` — Initial h0=0 zeros the first local weight derivative even though the score is positive and receives an adjoint from the last step.
- `rnn-backward-template` · `params, answer_expr, tolerance, solution` — h2=wa+1 and dh2/dw=a for positive entries, giving 2(wa+1)a=28 at seed.
- `rnn-backward-block` · `answer, tolerance, solution` — Negative first preactivation blocks propagation; the middle previous state is 0 and the final use contributes 2(4−3)×2=4.
- `rnn-backward-loop` · `accept, solution` — dw accumulates q times the previous stored state. q already accounts for the activation gate, and g updates only after this addition.
- `rnn-backward-read` · `answer, tolerance, solution` — Contributions −2×2 and −6×1 sum to −10.
- `rnn-distance-basics` · `options[shrink,grow,same], solution` — Starting from nonzero g, magnitude is |g|/2^k, decaying with path length.
- `rnn-distance-why` · `options[product,direct,short], solution` — Three derivative-one links multiply to 1; the loss arrives from state four rather than reading state one directly.
- `rnn-distance-template` · `params, answer_expr, tolerance, solution` — Three links of weight 3 multiply g=3 to 81. General expression 3w^k.
- `rnn-distance-half` · `answer, tolerance, solution` — State five to state one spans four links, so 8/2^4=.5.
- `rnn-distance-truncate` · `options[both,reset,full], solution` — Detaching a carried boundary state preserves its forward value while preventing gradients through the preceding chunk's computation.
- `rnn-distance-variable` · `answer, tolerance, solution` — Apply the local factors 12→24→6→3. Each intervening link appears once.
- `rnn-review-clipping` · `options[large,small,both], solution` — For a fixed-rate gradient update, clipping bounds parameter step norm. It cannot restore diminished long-distance contributions.
- `rnn-review-backward-math` · `answer, tolerance, solution` — With states 2→3→2 and active ReLUs, the two contributions are −4×3 and −4×2, summing to −20.
- `rnn-review-swap` · `options[context,count,weight], solution` — Shuffling alters preceding state histories; it preserves number of updates and tied parameters.
- `rnn-review-distance-math` · `answer, tolerance, solution` — From step four to two there are two extra multipliers of 3. Their ratio is 9 for nonzero incoming slope.
- `rnn-review-state-code` · `answer, tolerance, solution` — Forward score updates 3,2,9 all pass ReLU, so print yields 9.
- `rnn-review-backward-code` · `answer, tolerance, solution` — From t=3 slope 5 becomes 10. At t=2 the condition states[t]>0 is false, so next and final g is 0.
- `rnn-explain` · `rubric[forward,backward,add,distance], exemplar` — Rubric covers shared update, unrolling, adding weight-use contributions and gradient multiplication. The example powers of .5 and 2 give the corresponding limiting behaviors.
- `rnn-recall-state-say` · `rubric[inputs,shared], exemplar` — Current input and previous hidden state are the time-varying operands. The transition function and its parameters stay tied.
- `rnn-recall-state-contrast` · `options[state,batch,activation], solution` — State recurrence can carry earlier word information; independent batch rows or independent activations supply no such dependency.
- `rnn-recall-state-formula` · `answer, variables, solution` — Preactivation is wh+ux+b over signed sampled values. Activation was explicitly excluded.
- `rnn-recall-backward-say` · `rubric[graph,contributions], exemplar` — Unrolling gives one node per use; summing partials for the shared parameter follows the chain rule.
- `rnn-recall-backward-contrast` · `options[reverse,forward,batch], solution` — Reverse propagation follows time edges toward earlier states. Batch aggregation and forward execution address different computations.
- `rnn-recall-backward-formula` · `answer, variables, solution` — Given score derivative q after ReLU masking, previous-state slope equals wq.
- `rnn-recall-distance-say` · `rubric[shrink,grow], exemplar` — Identify vanishing or exploding according to magnitude of the contribution propagated over many steps.
- `rnn-recall-distance-contrast` · `options[truncate,clip,start], solution` — Truncation removes backward dependencies across a boundary; gradient clipping changes length and zero initialization supplies only the first state.
- `rnn-recall-distance-formula` · `answer, variables, solution` — Exactly three links of constant w yield gw³ for positive, zero and negative w over the sampled range.
