# Answer-field review for classification-softmax

The field paths below are relative to each exercise ID in `content/exercises/classification-softmax.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](classification-softmax-blind.md).

- `lab-classifier-shift` · `options[a,b,c], solution` — Subtracting 1002 leaves (−2,−1,0). Every exact ratio is unchanged; the largest numerator equals one and exponentials remain positive here. Revised solution limits its numeric claim to overflow.
- `sm-softmax-basics` · `options[a,b,c], solution` — Normalizing positive exponentials gives a positive vector of total one. Unnormalized exponentials and a one-hot hard decision are different objects.
- `sm-softmax-reason` · `options[a,b,c], solution` — All three positive numerators share the denominator 11.11, their sum. The maximum is less than one and unequal numerators remain unequal.
- `sm-softmax-faded` · `answer, tolerance, common_wrong, solution` — 2.72/11.11≈0.244824, which rounds to 0.24. 2.72 omits normalization. Tolerance accepts the expected rounded and full-precision answers.
- `sm-softmax-template` · `params, answer_expr, tolerance, solution` — Across the grid p_cat=exp(z1)/(exp(z1)+exp(z2)+1). At (2,0,0) it is 0.786986→0.79. Revised solution displays the two-decimal result requested.
- `sm-softmax-confusion` · `options[a,b,c], solution` — p_cat/p_dog=exp(2−1)=e; raw score ratio 2 and additive score gap 1 do not give this probability ratio.
- `sm-softmax-shift` · `options[a,b,c], solution` — Common +5 multiplies all numerators and denominator by exp(5). Absolute sign or larger cat value does not change relative scores.
- `sm-softmax-transfer` · `answer, tolerance, common_wrong, solution` — exp(2)/(exp(2)+3)=0.71123. Distractor 0.8808 counts just one rival; four classes supply three others.
- `sm-ce-basics` · `options[a,b,c,d], solution` — Observed dog selects p_dog=0.24. Highest p_cat, dog complement and the one-hot indicator one are not its forecast probability.
- `sm-ce-reason` · `options[a,b,c], solution` — 0<0.245<1 yields negative ln and positive loss. The probability itself is positive; training does not need a negative loss.
- `sm-ce-faded` · `answer, tolerance, common_wrong, solution` — −ln(0.25)=ln4≈1.386294→1.39; dropping the minus sign gives the negative distractor.
- `sm-ce-template` · `params, answer_expr, tolerance, common_wrong, solution` — k=1…9 yields −ln(k/10)>0; omission of minus yields the sign distractor. Revised solution rounds to the two places requested; at k=6 the display is 0.51.
- `sm-ce-confusion` · `options[a,b,c], solution` — Increasing exp(z_cat) with fixed dog numerator raises the denominator and lowers p_dog. The observed dog loss necessarily rises independent of which class leads.
- `sm-ce-bits` · `answer, tolerance, common_wrong, solution` — 3 bits corresponds to p=2⁻³, for −ln p=3ln2≈2.08 nats instead of 3.
- `sm-ce-transfer` · `answer, tolerance, common_wrong, solution` — Class 2 uses score 1 in denominator e²+1+e+1, hence L≈1.493812. Choosing digit 0 instead yields the lower 0.493812 distractor.
- `sm-grad-basics` · `options[a,b,c], solution` — From L=logsumexp(z)−z_true, derivative is p_k−y_k. Reversing signs or replacing labels with scores fails this derivative.
- `sm-grad-reason` · `options[a,b,c], solution` — For fixed w,x, z_k changes by Δb_k. The worked slopes differ by class and biases add rather than multiply.
- `sm-grad-faded` · `answer, tolerance, common_wrong, solution` — p_dog−1=−0.76. Returning 0.24 omits the label subtraction. A positive-rate bias update therefore raises dog.
- `sm-grad-template` · `params, answer_expr, tolerance, common_wrong, solution` — For all generated k and b, b_new=b−0.1(k/10−1). Seed −1→−0.96. Adding this negative slope instead lowers b.
- `sm-grad-confusion` · `options[a,b,c], solution` — Subtracting η times (0.67,−0.76,0.09) lowers cat and bird and raises dog. Both wrong-class probabilities are nonzero.
- `sm-grad-sum` · `answer, tolerance, common_wrong, solution` — Sum_k(p_k−y_k)=1−1=0. Missing slope must cancel the known −0.20; giving −0.20 doubles the imbalance.
- `sm-grad-transfer` · `answer, tolerance, common_wrong, solution` — Individual dog/digit parameter chain rule uses x=3: 3×(0.20−1)=−2.40. Returning −0.80 gives the score slope alone.
- `sm-explain-softmax` · `solution, rubric[probabilities,loss,slopes], exemplar` — Exact p=(e²,1,1)/(e²+2) yields rounded (0.79,0.11,0.11). Bird loss ln(e²+2)=2.24 rounded, and gradient p−(0,0,1)=(0.79,0.11,−0.89) rounded. All three required criteria and exemplar match.
- `sm-recall-softmax-say` · `rubric[first,second], exemplar` — Rubric asks for positive exponentials and unit-sum normalization. Revised exemplar states positivity alongside the normalization step.
- `sm-recall-softmax-contrast` · `options[a,b,c], solution` — Common shift preserves each ratio e^(z_i−z_j). It changes neither the spread nor concentration of class mass. Revised c explains the unchanged ratios directly.
- `sm-recall-softmax-formula` · `answer, variables, solution` — At (0,0,0), exp(z1)/Σ exp(z)=1/3; all three scores enter the denominator throughout their sampled ranges.
- `sm-recall-cross-entropy-say` · `rubric[first,second], exemplar` — The two required criteria and exemplar give minus the natural logarithm of true-class probability and its large value near zero.
- `sm-recall-cross-entropy-contrast` · `options[a,b,c], solution` — Holding dog fixed in score does not fix its share of a larger denominator. Its probability decreases and negative log rises.
- `sm-recall-cross-entropy-formula` · `answer, variables, solution` — ln(Σe^z)−z1 equals −ln(p1) by log rules; with equal scores it gives ln3. Variables restrict values to a numerically modest interval.
- `sm-recall-gradient-say` · `rubric[first,second], exemplar` — The two rubric items specify exactly one activated label coordinate and elementwise subtraction from p. Exemplar uses the same class order for both.
- `sm-recall-gradient-contrast` · `options[a,b,c], solution` — Given multiclass finite logits, p_true<1 and all other p>0. The positive descent step on each additive bias therefore raises only the true score and lowers the rest.
- `sm-recall-gradient-formula` · `answer, variables, solution` — p−y is negative when y=1 and positive when y=0, as confirmed by p sampled strictly between 0 and 1.

Independent recheck. Shifting logits by any finite c multiplies numerator and denominator by exp(c), so each probability and each pairwise ratio is invariant. For logits (0,1,2), subtracting 2 gives (−2,−1,0), bounding each exponential by 1 in real arithmetic. For sm-softmax-template, logits (2,1,0) give 0.66524…→0.67; for sm-ce-template, true-class probability 0.4 gives −ln(0.4)=0.91629…→0.92. The two revised solutions show the same precision as requested. sm-recall-softmax-say explicitly checks the positive exponentials and normalization.
