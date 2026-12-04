# Answer-field review for information-theory

The field paths below are relative to each exercise ID in `content/exercises/information-theory.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](information-theory-blind.md).

- `it-surprise-basics` · `options[a,b,c], solution` — Surprise equals −log₂ assigned probability. Past counts may estimate that probability; neither raw count nor simultaneous events define this quantity.
- `it-surprise-why` · `options[a,b,c], solution` — Rain 1/4 vs sun 1/2 has twice the reciprocal and therefore one extra bit of surprise. The chance decreases while surprise rises.
- `it-surprise-fixed` · `answer, tolerance, solution` — Three doublings from 1 yield 8, so −log₂(1/8)=3 bits.
- `it-surprise-template` · `answer_expr, tolerance, solution, params` — Across integer k=2…6, r=1/2ᵏ implies −log₂r=k. Seed k=5.
- `it-surprise-product` · `answer, tolerance, solution` — HHH has probability 1/8 by independence; its surprise equals three 1-bit contributions.
- `it-surprise-robot` · `options[a,b,c], solution` — Identical observed failures were assigned different probabilities; first earns 3 bits, second 1.
- `it-entropy-basics` · `options[a,b,c], solution` — Entropy weights each surprise by its actual probability. An unweighted average works for equiprobable cases; a maximum is a distinct statistic.
- `it-entropy-why` · `options[a,b,c], solution` — True sun probability is one half. Its one-bit surprise contributes half a bit; this is neither a discount for predictability nor a fixed ratio to the surprises of all outcomes.
- `it-entropy-fixed` · `answer, tolerance, solution` — Either fair-coin outcome contributes a one-bit surprise; half of each gives one.
- `it-entropy-template` · `answer_expr, tolerance, solution, params` — All 2ᵏ equiprobable outcomes have k bits of surprise. Averaging a constant gives k throughout k=1…5.
- `it-entropy-zero` · `options[a,b,c], solution` — When p=(1,0,0), the sure outcome has zero surprise and the conventional limit p log p→0 for the impossible outcomes prevents an infinite contribution.
- `it-entropy-sensor` · `answer, tolerance, solution` — 0.5×1+0.25×2+0.125×3+0.125×3=1.75 bits.
- `it-cross-basics` · `options[a,b,c], solution` — In H(p,q) the weights are p and forecast surprises come from q. Swapping them generally changes the score; using q for both gives H(q).
- `it-cross-why` · `options[a,b,c], solution` — Sun occurs with actual chance 1/2 and assigned forecast chance 1/4 gives surprise 2. Correctness alone cannot determine the log loss.
- `it-cross-fixed` · `answer, tolerance, solution` — Uniform binary forecast assigns one bit to either label; weighting by (1/4,3/4) still gives one.
- `it-cross-template` · `answer_expr, tolerance, solution, params` — For k=1…6, the observed label gets probability 2⁻ᵏ, hence log loss k; seed 4.
- `it-cross-zero` · `options[a,b,c], solution` — As q approaches zero the correct-class loss diverges to +∞. Neither a fixed one-bit mistake penalty nor the probability itself equals this log loss.
- `it-cross-robot` · `answer, tolerance, solution` — True-class probabilities 1/4 and 1/16 give losses 2 and 4; equally averaging examples yields 3.
- `it-cross-confidence` · `options[a,b,c], solution` — Both classifiers pick dog for a cat. Their accuracies tie at zero; forecast losses are 2 and 3 with the less-supported cat incurring 3.
- `it-kl-basics` · `options[a,b,c], solution` — D(p‖q)=H(p,q)−H(p) excludes intrinsic uncertainty and need not equal a classification error rate. Revised a distinguishes perfect distributional forecasts from predicting every random outcome.
- `it-kl-why` · `options[a,b,c], solution` — 1.75−1.5 removes baseline entropy, leaving 0.25 bits of forecast mismatch. This neither makes KL symmetric nor subtracts misclassification counts.
- `it-kl-fixed` · `answer, tolerance, solution` — H(p,q)−H(p)=1.25−1=0.25 bits.
- `it-kl-template` · `answer_expr, tolerance, solution, params` — Generated H(p)=1 stays fixed. Subtract the two cross-entropies (1+a/4)−(1+b/4)=(a−b)/4. Grid ensures an actual decrease.
- `it-kl-direction` · `options[a,b,c], solution` — Forward KL puts all mass on the first outcome with probability ratio 1/(1/2)=2; reverse puts positive mass where forecast assigns zero, giving infinity.
- `it-kl-robot` · `options[a,b,c], solution` — H(p) is fixed on the specified observed distribution so a 0.5-bit cross-entropy drop entails a 0.5-bit KL drop. Neither zero mismatch nor changed target entropy follows.
- `it-check-entropy` · `answer, tolerance, solution` — log₂4=2; averaging four identical two-bit surprises leaves 2.
- `it-check-loss` · `answer, tolerance, solution` — Forecast probability 1/4 for the observed class gives log₂4=2 bits.
- `it-diagnostic` · `answer, tolerance, solution` — Weight 1,2,2-bit surprises by 1/2,1/4,1/4 to obtain 1.5.
- `it-core-cross` · `answer, tolerance, solution` — Forecast surprises are 1,2,2. Actual probabilities (1/4,1/4,1/2) weight these to 1.75.
- `it-review-match` · `options[a,b,c], solution` — q=p gives shared H(p,p)=H(p) and zero KL. Positive entropy can persist; revised a specifies the precise point-mass condition for zero entropy.
- `it-transfer-grasp` · `options[a,b,c], solution` — Equal accuracy leaves actual-label probabilities unconstrained. Different forecasts can earn unequal log loss while choosing the same classes.
- `it-explain-classification` · `rubric[surprise,kl,fixed-entropy], exemplar, solution` — All three rubric elements map to −log₂qᵢ, p-weighted average and constant H(p); revised prompt asks explicitly for bits, matching its base-two criterion.
- `lab-gauss-forecast-gap` · `answer, tolerance, solution` — Actual entropy 1.5, forecast cross-entropy 1.75. Same recorded order gives a positive 0.25-bit excess.
- `it-recall-surprise-say` · `rubric[meaning,formula,halving], exemplar` — The meaning and formula criteria give −log₂r, increasing for rarer events. Halving r adds exactly one, as now requested by the prompt and shown by its exemplar.
- `it-recall-surprise-contrast` · `options[a,b,c,d], solution` — The single-outcome quantity is surprise. Entropy averages true surprise, cross-entropy averages forecast surprise and KL compares the two averages.
- `it-recall-surprise-formula` · `answer, variables, solution` — −log₂r=log₂(1/r) throughout r>0; at r=1 it is zero.
- `it-recall-entropy-say` · `rubric[average,actual,equal], exemplar` — Actual p gives both weights and surprises. On a finite support of size K, H=log₂K−KL(p‖uniform) is greatest at the uniform distribution. Revised prompt and exemplar now include this weighted rubric item.
- `it-recall-entropy-contrast` · `options[a,b,c,d], solution` — Only H(p) uses p twice. H(p,q) uses q inside logs, KL measures excess and a daily loss is one observation rather than an average.
- `it-recall-entropy-formula` · `answer, variables, solution` — Binary H=−p log₂p−(1−p)log₂(1−p) throughout sampled interior p; equals one at p=0.5.
- `it-recall-cross-say` · `rubric[forecast,actual,loss], exemplar` — Forecast probabilities enter the log and actual probabilities weight the terms. Revised question and exemplar also name classification log loss as required for full rubric credit.
- `it-recall-cross-contrast` · `options[a,b,c,d], solution` — a places q in the logarithms and p in the weights. The alternatives yield H(q,p), H(p) or H(q), respectively, in b,c,d order.
- `it-recall-cross-formula` · `answer, variables, solution` — In H(p,q), −p log₂q−(1−p)log₂(1−q) is finite for interior q even at p=0 or p=1. The stated domains support these endpoints.
- `it-recall-kl-say` · `rubric[meaning,difference,zero], exemplar` — KL is extra expected forecast surprise relative to p and equals H(p,q)−H(p). Revised prompt and exemplar cover q=p giving zero, the third rubric criterion.
- `it-recall-kl-contrast` · `options[a,b,c,d], solution` — Only KL must be zero at q=p. With several positive masses, entropy, cross-entropy and the surprise of a least-likely possible outcome can be positive. Revised b states the exact support condition.
- `it-recall-kl-formula` · `accept, regex, solution` — The missing H(p,q) matches all accepted symbolic and word aliases. H(q,p) generally differs, e.g. p=(1,0),q=(1/2,1/2).

Independent correction check of it-kl-basics, it-review-match, and it-recall-kl-contrast. For a fair coin and matching q, H(p)=H(p,q)=1 bit, KL=0. For a certain outcome and matching q all three are zero (zero-mass terms contribute zero). Thus KL vanishes in both examples while entropy need not vanish. For a fair coin and q=(0.25,0.75), cross-entropy is (2+log2(4/3))/2 and KL is this quantity minus 1. For the surprise, entropy, cross-entropy and KL recall explanations, halving positive probability adds one bit, entropy weights −log2 p by p, cross-entropy weights −log2 q by p, and subtracting entropy yields KL. For finite support of size n, KL(p||uniform)=log2 n−H(p) establishes the maximum and its equality condition.
