# Answer-field review for momentum-adam

The field paths below are relative to each exercise ID in `content/exercises/momentum-adam.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](momentum-adam-blind.md).

- `mad-memory-basics` · `options[a,b,c,d], solution` — A single signed history per coordinate distinguishes a from latest-only, unsigned and cross-parameter alternatives.
- `mad-memory-why` · `options[a,b,c,d], solution` — Old and fresh contributions are +.75 and −1, giving −.25 and a +.05 move. The competing weight and magnitude rules change the calculation.
- `mad-memory-template` · `params, answer_expr, tolerance, solution` — .75 old+.25g yields −1.25 at seed and supports negative/zero inputs.
- `mad-memory-zero` · `options[a,b,c,d], solution` — With g=0 memory decays from 4 to 3, then positive rate .2 gives −.6. Remaining instructions would erase memory, reverse direction or omit decay.
- `mad-memory-update-template` · `params, answer_expr, tolerance, solution` — Composition of the same two recurrences gives 4.6. Parentheses preserve gradient sign over the parameter domain.
- `mad-memory-robot` · `options[a,b,c,d], solution` — For fixed positive old m and opposite fresh g, lowering β raises the weight on g. Signs are retained.
- `mad-scale-basics` · `options[a,b,c,d], solution` — One squared-gradient average per parameter distinguishes v from signs, parameter values and batch size.
- `mad-scale-why` · `options[a,b,c,d], solution` — Starting from zero gives m=.25g and v=.25g². Both ratios are .5 for g=4 and g=2.
- `mad-squares-template` · `params, answer_expr, tolerance, solution` — .75 old+.25g² is nonnegative throughout the domain. The seed gives 18.
- `mad-squares-sign` · `options[a,b,c,d], solution` — Squaring −4 and then weighting by .25 yields +4. The alternatives retain sign, omit square or omit weight.
- `mad-denominator-template` · `params, answer_expr, tolerance, solution` — Since s≥1, sqrt(s²)=s and ks/s=k including negative k. Seed gives 1.
- `mad-scale-new-model` · `options[a,b,c,d], solution` — Separate size estimates 1 and 4 divide identical numerators 2 to give 2 and .5. Shared-pool alternatives change the method.
- `mad-correction-basics` · `options[a,b,c,d], solution` — Unrolled EMA weights total 1−β^t. Correction restores unit sum without deleting history or removing batch variability.
- `mad-correction-why` · `options[a,b,c,d], solution` — After two steps the observed-gradient weights are 3/16 and 4/16, hence .4375. 1.75 divided by that weight gives 4.
- `mad-correction-template` · `params, answer_expr, tolerance, solution` — Raw q/16 divided by 7/16 gives q/7. Absolute tolerance just over .0005 covers the requested three decimal places.
- `mad-correction-clock` · `options[a,b,c,d], solution` — Two epochs of ten updates each put the next included gradient at 21. Using 20 omits the update and epoch indices count different units.
- `mad-correction-two-memories` · `options[a,b,c,d], solution` — The first and second divisors are .5 and .25, respectively. Using one for both reproduces the distractors' 8s.
- `mad-correction-changing` · `options[a,b,c,d], solution` — Weights on old +4 and new −4 have ratio 3:4, giving −4/7 after normalization.
- `mad-adam-basics` · `options[a,b,c,d], solution` — Only b subtracts, takes the root of the corrected second moment, and adds epsilon outside the root.
- `mad-adam-why` · `options[a,b,c,d], solution` — Root 16 to get 4 then add 1; adding raw moments gives 5 coincidentally.
- `mad-adam-template` · `params, answer_expr, tolerance, solution` — Here 4s−1>0, so denominator equals 4s and .2ks/(4s)=.05k. Seed 4.1 agrees.
- `mad-epsilon-position` · `options[a,b,c,d], solution` — Both corrected moments vanish. 0 divided by positive epsilon is zero.
- `mad-adam-store` · `options[a,b,c,d], solution` — Raw (1,4) multiplied by .75 produces (.75,3); corrected estimates are used only in the current move.
- `mad-adam-rate` · `options[a,b,c,d], solution` — Shared ratio 2/(3+1)=.5. Changes −.2 and −.1 track the multiplier directly.
- `mad-explain-adam` · `rubric[memories,squared-memory,move,epsilon], exemplar, solution` — The rubric and exemplar give both moment meanings, the corrected update and positive denominator. Added an explicit request for the optional scored epsilon explanation so a learner can supply all scored content.
- `mad-recall-momentum-say` · `rubric[direction,memory], exemplar` — Direction is opposite signed EMA. Larger β leaves a larger β^k fraction of a past contribution after k steps.
- `mad-recall-momentum-contrast` · `options[a,b,c], solution` — Given 0<β<1, mprev>0 and rate>0, new m remains positive, forcing the parameter down.
- `mad-recall-momentum-formula` · `answer, variables, solution` — EMA coefficients sum to one including β=0; answer retains the signed g.
- `mad-recall-scale-say` · `rubric[squares,root], exemplar` — Squaring avoids cancellation; taking the root restores gradient units for coordinate-wise division.
- `mad-recall-scale-contrast` · `options[a,b,c], solution` — At fixed positive numerator and two positive denominators, the larger root yields a strictly smaller ratio.
- `mad-recall-scale-formula` · `answer, variables, solution` — Gradient is squared before weighting by 1−β2 and adding retained nonnegative vprev.
- `mad-recall-correction-say` · `rubric[zero,divide], exemplar` — The missing weight is β^t on zero; dividing by remaining weight removes the zero-start effect.
- `mad-recall-correction-contrast` · `options[a,b,c], solution` — Correction rescales the history already seen, neither measuring unseen gradients nor discarding past batches.
- `mad-recall-correction-formula` · `answer, variables, solution` — From β<1 and positive integer t the divisor 1−β^t is strictly positive across variable samples.
- `mad-recall-adam-say` · `rubric[use,keep], exemplar` — Corrected moments scale the present move. Raw m and v persist into the next batch recursion.
- `mad-recall-adam-contrast` · `options[a,b,c], solution` — The positive additive constant alone guarantees a positive divisor at v=0. Neither η nor m enters that divisor.
- `mad-recall-adam-formula` · `answer, variables, solution` — Substituting corrected m,v into the standard update gives w−ηm/(sqrt(v)+eps). eps>0 and v≥0 ensure a defined quotient.

Independent correction check of mad-explain-adam. The new stem explicitly asks why epsilon occurs in the denominator. If the starting gradient is zero then both corrected moment estimates are zero: with positive epsilon the update is zero, while omitting it produces 0/0. This verifies both the tested explanation and its alignment with the prompt.
