# Answer-field review for weight-init-normalization

The field paths below are relative to each exercise ID in `content/exercises/weight-init-normalization.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](weight-init-normalization-blind.md).

- `wi-depth-chain-basics` · `solution, options[a,b,c,d]` — A nonzero signal has magnitude |x|/2^d. Added magnitude to b feedback as −2<1 would instead amplify.
- `wip-chain-self-explain` · `solution, options[a,b,c,d]` — The local derivative is .5 independent of loss. Chain rule multiplies incoming adjoint rather than averaging slopes or differentiating a ReLU here.
- `wip-chain-output` · `solution, answer, tolerance, common_wrong` — 3^4=81; 12 adds four factors and 27 omits one.
- `wip-chain-template` · `solution, tolerance, common_wrong, params, answer_expr` — For x=1 successive weights give w^L, seed 5.0625. Corrected wL feedback to discuss forward weights. Excluded identical wrong results, e.g. for w=2,L=4 both wL and w^(L−1) give 8.
- `wip-chain-slope` · `solution, answer, tolerance, common_wrong` — Only layers 2–6 intervene; .5^5=.03125, not .5^6 or the sum of derivatives.
- `wip-chain-near-one` · `solution, options[a,b,c,d]` — 1.1^50≈117.39. Linear approximations using 50×1.1 or 1+50×.1 lose compounding.
- `wip-chain-negative` · `solution, answer, tolerance, common_wrong` — Five doublings and sign flips give −32; 32 misses sign and −10 adds weights.
- `wip-chain-robot` · `solution, options[a,b,c,d]` — Qualified solution and a/b by factor magnitude. A negative multiplier −2 lies below one but doubles a gradient's magnitude.
- `wip-chain-weight-update` · `solution, answer, tolerance, common_wrong` — Adjoint 4 multiplied by three downstream .5s and input 1 gives weight derivative .5. Subtract .2×.5 from 1 to get .9.
- `wi-init-scale-basics` · `solution, options[a,b,c,d]` — Added independent zero-mean weight assumptions to the na² second-moment formula. Those assumptions cancel cross terms; arbitrary correlated weights can violate it.
- `wip-init-self-explain` · `solution, options[a,b,c,d]` — By score symmetry ReLU removes half the second moment, requiring twice the preactivation second moment or sqrt(2) times the weight RMS.
- `wip-init-three-inputs` · `solution, answer, tolerance, common_wrong` — Two squared scores are 9 and six are 1, so their average is 3. Mean score 0 and maximum square 9 differ.
- `wip-init-lecun-template` · `solution, tolerance, common_wrong, params, answer_expr` — For n=k², 1/k (seed .071 when rounded) contrasts with 1/k² and k. k≥4 keeps answers apart.
- `wip-init-score-size` · `solution, answer, tolerance, common_wrong` — Expected score square 400×.1²=4. Its square root is 2; 40 corresponds to aligned terms.
- `wip-init-same-weights` · `solution, options[a,b,c,d]` — Symmetric initial parameters receiving identical updates remain equal, so the two neurons always compute the same function.
- `wip-init-five-layers` · `solution, answer, tolerance, common_wrong` — Five layers each multiply RMS by sqrt(100)×.2=2. Answer 32 vs 1024 from squaring each gain and 3200000 from aligned terms.
- `wip-init-robot` · `solution, options[a,b,c,d]` — sqrt(2/256)=.08839; wrong numbers omit ReLU compensation, root, or fan-in correction.
- `wi-layer-norm-basics` · `solution, options[a,b,c,d]` — Per-example mean and variance feed centering and division with epsilon, followed by learned affine parameters.
- `wip-ln-self-explain` · `solution, options[a,b,c,d]` — Squared centered deviations average to 25, giving SD 5 distinct from their mean 0 or their largest magnitude 7.
- `wip-ln-mean` · `solution, answer, tolerance, common_wrong` — (15−8)/5=1.4; 7 skips division and 3 skips centering.
- `wip-ln-std-template` · `solution, tolerance, common_wrong, params, answer_expr` — Offsets ±7d and ±d yield population variance 25d² and SD 5d. Mean absolute deviation and sample SD differ for d≥1.
- `wip-ln-value` · `solution, answer, tolerance, common_wrong` — Mean 10, SD 4. Last deviation 6 yields 1.5, or .375 if wrongly divided by variance.
- `wip-ln-drift` · `solution, options[a,b,c,d]` — With ignored epsilon, multiplying all entries by ten scales both centered entries and SD, canceling in ratio.
- `wip-ln-gain-shift` · `solution, answer, tolerance, common_wrong` — The centered and scaled value is −1.5; 2×(−1.5)+.5 gives −2.5. Multiplying the shift too gives −2.
- `wip-ln-robot` · `solution, options[a,b,c,d]` — Shifting all entries by 50 also shifts mean by 50, keeping centered entries and variance fixed.
- `wi-batch-norm-basics` · `solution, options[a,b,c,d]` — The grid convention gives BatchNorm statistics by columns and LayerNorm statistics by rows; both support affine parameters.
- `wip-bn-self-explain` · `solution, options[a,b,c,d]` — Training column [1,5,1,5] has mean 3 and SD 2. Statistics come from the same neuron in the current batch.
- `wip-bn-direction` · `solution, options[a,b,c,d]` — Each neuron has its own column; statistics across all entries or only one row would pool different neurons.
- `wip-bn-column-value` · `solution, answer, tolerance, common_wrong` — Column mean 80 and population variance 2500 yield (150−80)/50=1.4. The wrongs omit either division or subtraction.
- `wip-bn-saved-template` · `solution, tolerance, common_wrong, params, answer_expr` — Input mu+d yields d/s. Nonzero d, positive mean, and s≥2 separate the key from both wrong expressions.
- `wip-bn-two-examples` · `solution, options[a,b,c,d]` — Any pair a<b has centered entries ±(b−a)/2 and SD (b−a)/2, yielding ±1 with epsilon ignored.
- `wip-bn-robot` · `solution, options[a,b,c,d]` — LayerNorm computes statistics from one example during training and evaluation. Standard BatchNorm tracks training statistics for evaluation.
- `wi-explain` · `solution, rubric[depth,initialization,layernorm,gain-shift], exemplar` — Rubric covers exponential scale changes, fan-in-adjusted weight scale, within-example standardization and learned affine transformation, with epsilon represented in both model answers.
- `wi-recall-depth-say` · `rubric[point0,point1], exemplar` — Forward activation and backward sensitivity both multiply by .5 per step, driving magnitudes toward zero.
- `wi-recall-depth-contrast` · `options[a,b,c], solution` — A nonzero final adjoint becomes smaller by a factor .5 at each backward step, so earlier gradients are much smaller.
- `wi-recall-depth-formula` · `answer, variables, solution` — xw^d holds for every sampled positive integral depth and for negative as well as positive w.
- `wi-recall-init-say` · `rubric[point0,point1], exemplar` — Independent centered weights add second moments with fan-in; symmetric ReLU discards half the squared signal, justifying larger weight variance.
- `wi-recall-init-contrast` · `options[a,b,c], solution` — He targets scale after both weighted sum and ReLU. Replaced c feedback with explanation of why later training can change this initial scale.
- `wi-recall-init-formula` · `answer, variables, solution` — Taking square root of weight variance 2/n yields requested RMS for positive n.
- `wi-recall-layer-say` · `rubric[point0,point1], exemplar` — Per-example centering and division by sqrt(s²+epsilon) account for both rubric fields.
- `wi-recall-layer-contrast` · `options[a,b,c], solution` — One example's layer features supply moments rather than the batch or previously stored statistics.
- `wi-recall-layer-formula` · `answer, variables, solution` — Ignoring epsilon yields (h_i−mu)/s over strictly positive s.
- `wi-recall-batch-say` · `rubric[point0,point1], exemplar` — Training groups examples per neuron. With tracking, evaluation uses saved mean and variance estimates per neuron.
- `wi-recall-batch-contrast` · `options[a,b,c], solution` — Running per-neuron estimates can aggregate several batches; evaluation neither takes only the final batch nor recomputes a feature mean across the current example.
- `wi-recall-batch-formula` · `answer, variables, solution` — Normalize (h−mu)/s then apply gamma and beta, including negative or zero gains in the variable domain.

Independent correction checks. A scalar chain multiplying by −0.5 at each layer alternates signs while its magnitude decreases as 0.5^L; with −2 it grows as 2^L. Magnitude, rather than the signed comparison to 1, determines this behavior. For the linear chain template, w=2,L=4 gives w×L=w^(L−1)=8 despite the correct 2^4=16; the added constraint excludes this diagnostic collision. For independent zero-mean initial weights with second moment a² independent of the inputs, conditioning on the inputs gives E[(Σwᵢxᵢ)²|x]=a²Σxᵢ². Initialization fixes this scale only before training updates.
