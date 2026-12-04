# autoregressive-lm grader review

[Recorded blind answers](autoregressive-lm-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `lab-char-transformer-loss-and-samples` — Required training, generation. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The evidence compares like-for-like training inputs and distinguishes teacher-forced performance from free-running generation.
- `alm-next-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Each row distributes mass over the vocabulary for the immediately following token given the current prefix.
- `alm-next-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Dividing by the total exponential mass makes probabilities sum to one. Zero logits still contribute positive mass.
- `alm-next-count` — Blind 0.2. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: Five equal logits have equal shares of one.
- `alm-next-meaning` — Submitted a, b, c, d. Only a earned credit. Field review: The conditioning event fixes the prefix and the event being predicted is the immediate next word.
- `alm-next-softmax-template` — Blind 0.83. Checked 6 legal parameter combinations with adjacent submissions ±0.01 and 12 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/6 cases. Field review: exp(3)/(exp(3)+4)=.83393.
- `alm-next-chain-template` — Blind 0.14. Checked 64 legal parameter combinations with adjacent submissions ±0.01 and 64 authored wrong-answer feedback submissions. Field review: Multiply .7 by .2 for the specified continuation after the prefix.
- `alm-next-longer` — Blind 0.1. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: .5*.4*.5=.1 by the chain rule.
- `alm-next-robot` — Blind 4000. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Four positions each produce 1000 probabilities.
- `alm-tf-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Each training prediction is conditioned on true earlier tokens despite any preceding prediction errors.
- `alm-tf-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: The sum of negative logs equals the negative log of the joint conditional probability, the product of the three factors.
- `alm-tf-count-template` — Blind 26. Checked 36 legal parameter combinations with adjacent submissions ±0.01 and 36 authored wrong-answer feedback submissions. Field review: A 27-token window supplies 26 consecutive in-window target pairs.
- `alm-tf-target` — Submitted a, b, c, d. Only a earned credit. Field review: The token immediately after sat is on.
- `alm-tf-loss-template` — Blind 1.17. Checked 729 legal parameter combinations with adjacent submissions ±0.01 and 1458 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/729 cases. Field review: -ln(.6*.1*.5)/3=1.16885.
- `alm-tf-mask` — Submitted a, b, c, d. Only a earned credit. Field review: The true next token already appears in the supplied sentence. An unmasked model can simply copy it.
- `alm-tf-code` — Accepted sat on and  sat on . Rejected on sat. Field review: The two slices align token index 2 with token index 3. Python replay printed sat on on the supplied inputs.
- `alm-tf-total-loss` — Blind 0.54. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: -(4*ln(.9)+ln(.1))/5=.5448.
- `alm-tf-batch` — Blind 800. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Each independent 101-token reply yields 100 targets and no cross-reply targets are scored.
- `alm-gen-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Autoregression extends the prefix one selected token at a time.
- `alm-gen-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Cumulative probability intervals put .72 in on's interval [.4,.9).
- `alm-gen-greedy` — Submitted a, b, c, d. Only a earned credit. Field review: Greedy decoding chooses the unique maximum of .5.
- `alm-gen-draw` — Submitted a, b, c, d. Only a earned credit. Field review: sat occupies [.4,.8), which contains .45.
- `alm-gen-two-draws-template` — Blind 0.06. Checked 81 legal parameter combinations with adjacent submissions ±0.01 and 81 authored wrong-answer feedback submissions. Field review: The second draw's probability already conditions on drawing on, so .6*.1=.06.
- `alm-gen-greedy-repeat` — Submitted a, b, c, d. Only a earned credit. Field review: Deterministic tie-breaking selects 3 and identical prefixes then give identical continuations by induction.
- `alm-gen-code` — Accepted cat and  cat . Rejected sat. Field review: The cumulative thresholds are .2 and .3, so .25 selects cat. Python replay printed cat on the supplied inputs.
- `alm-gen-drift` — Submitted a, b, c, d. Only a earned credit. Field review: Generation changes subsequent model inputs while leaving model parameters and causal masking intact.
- `alm-gen-robot` — Blind 7. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Twelve total tokens minus five observed requires seven selections and thus seven predictions, starting with the prompt.
- `alm-gen-uniform-intervals` — Blind 0.5. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: The disjoint intervals have lengths .3 and .2.
- `alm-explain-final` — Required r1, loss, r3. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The loss is evaluated on observed targets, while generation conditions on the model's own accumulated choices.
- `alm-recall-next-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Logits and attention weights are distinct from the vocabulary probabilities.
- `alm-recall-next-contrast` — Submitted a, b, c. Only a earned credit. Field review: The vertical bar fixes the preceding words and sat is the immediate next event.
- `alm-recall-next-formula` — Accepted a*b and (a*b)+0. Rejected a+b. Field review: By the conditional chain rule the second factor already incorporates the first event.
- `alm-recall-teacher-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The causal mask prevents the target from entering its predecessor's representation.
- `alm-recall-teacher-contrast` — Submitted a, b, c. Only b earned credit. Field review: Shift the input one position ahead to get x_(t+1).
- `alm-recall-teacher-formula` — Accepted -(ln(p)+ln(q))/2 and (-(ln(p)+ln(q))/2)+0. Rejected -ln((p+q)/2). Field review: Average the negative natural logs of the two true-token probabilities.
- `alm-recall-sampling-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: An early sampled deviation can change all later prefixes.
- `alm-recall-sampling-contrast` — Submitted a, b, c. Only c earned credit. Field review: Random sampling assigns per-token chances according to the distribution, unlike argmax or training-time teacher forcing.
- `alm-recall-sampling-contrast2` — Submitted a, b, c. Only a earned credit. Field review: A new selected token changes the conditioning sequence and hence its next-token distribution.
- `alm-code-target-offset` — Submitted a, b, c. Only b earned credit. Field review: inputs[t] points to tokens[t+1], so its successor is tokens[t+2].
- `alm-code-sample-boundary` — Accepted ash and "ash". Rejected elm. Field review: At cumulative .5 the strict comparison is false; .5 is inside [.5,.75). Python replay returned ash on the supplied inputs.
- `alm-code-refresh-prefix` — Submitted a, b, c. Only a earned credit. Field review: Recompute predict(prefix) before each draw using the current growing prefix.

Independent correction check. For z=3, alm-next-softmax-template gave full credit to 0.83 and emitted the authored diagnostic feedback for 0.43 and 0.95. For probabilities (0.6,0.1,0.5), the negative log of their product is 3.50656, and division by three gives 1.16885. alm-tf-loss-template accepted 1.17 and dispatched the intended feedback for 3.51 and −1.17.
