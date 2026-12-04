# Independent answers for classification-softmax

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `lab-classifier-shift` — a. exp(z−1002)=exp(z)exp(−1002); common factor cancels in the ratio.
- `sm-softmax-basics` — a. For finite logits each exp(z) is positive and the normalized vector sums to one.
- `sm-softmax-reason` — b. Normalize by the sum of exponentials to get total mass one.
- `sm-softmax-faded` — 0.24. 2.72/11.11≈0.2448.
- `sm-softmax-template` — 0.79. exp(2)/(exp(2)+2)≈0.787.
- `sm-softmax-confusion` — c. Probability ratio is exp(2−1)=e.
- `sm-softmax-shift` — a. Adding 5 multiplies all exponentials by the same positive factor.
- `sm-softmax-transfer` — 0.71. exp(2)/(exp(2)+3)≈0.711.
- `sm-ce-basics` — a. The observed dog received probability 0.24.
- `sm-ce-reason` — c. Since 0.245 lies between zero and one its log is negative, so the loss is positive.
- `sm-ce-faded` — 1.39. −ln(0.25).
- `sm-ce-template` — 0.51. −ln(0.6).
- `sm-ce-confusion` — a. Cat's increasing exponential increases the sum in the denominator, lowering p_dog.
- `sm-ce-bits` — 2.08. Three bits corresponds to q=1/8; −ln(1/8)=3ln2.
- `sm-ce-transfer` — 1.49. −ln[e/(e²+1+e+1)]=ln(e²+e+2)−1≈1.49.
- `sm-grad-basics` — b. ∂L/∂zₖ=pₖ−yₖ.
- `sm-grad-reason` — c. Additive bias changes score one-for-one holding wₖx fixed.
- `sm-grad-faded` — −0.76. Dog probability minus true indicator.
- `sm-grad-template` — −0.96. −1−0.1×(0.6−1)=−0.96.
- `sm-grad-confusion` — c. The dog slope is negative while the cat and bird slopes are positive.
- `sm-grad-sum` — 0.20. All score slopes sum to zero, and the two supplied slopes sum to −0.20.
- `sm-grad-transfer` — −2.40. (0.2−1)×3.
- `sm-explain-softmax` — p=(0.79,0.11,0.11) from (e²,1,1)/(e²+2). Bird loss ln(e²+2)≈2.24. Gradient p−(0,0,1)≈(0.79,0.11,−0.89).
- `sm-recall-softmax-say` — Exponentiate each score and divide by the sum of the exponentials over all classes. The resulting positive probabilities sum to one.
- `sm-recall-softmax-contrast` — b. Common exponential factor cancels.
- `sm-recall-softmax-formula` — exp(z1)/(exp(z1)+exp(z2)+exp(z3)).
- `sm-recall-cross-entropy-say` — Take minus the natural log of the probability assigned to the observed label. It grows when that probability approaches zero.
- `sm-recall-cross-entropy-contrast` — c. Raising cat lowers the probability assigned to the observed dog.
- `sm-recall-cross-entropy-formula` — ln(exp(z1)+exp(z2)+exp(z3))-z1.
- `sm-recall-gradient-say` — Set y to 1 at the observed class and 0 elsewhere. Subtract the corresponding one-hot entry from each predicted probability to obtain score gradients.
- `sm-recall-gradient-contrast` — a. For finite scores, true component p−1<0 and all other p>0; subtracting the slopes raises the true score and lowers the others.
- `sm-recall-gradient-formula` — p-y.
