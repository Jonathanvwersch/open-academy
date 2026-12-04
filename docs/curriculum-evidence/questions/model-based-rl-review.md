# model-based-rl answer-field review

The [blind responses](model-based-rl-blind.md) were recorded before opening the authored bank. Each row covers the solution and any authored feedback, options, rubrics or exemplars. The numeric grid check used the learner grader, independent arithmetic and neighboring submissions of ±0.01. Displayed Python fragments were executed with the operations explicitly requested in their stems.

- `dyna-model-basics` — Confirmed a versus b, c by individual submission. The environment returns an immediate outcome. The next action comes from a policy, and action value measures discounted continuation.
- `dyna-model-self` — Confirmed c versus a, b by individual submission. A cold successor is possible and nonterminal, so its best Q enters that branch. The starting state alone cannot select the continuation.
- `dyna-model-sample` — Blind code accepted. Equivalent model.get((state, action)) rejected. Executed all accepted lookups on both dictionary entries. The original wording also permitted model.get((state, action)), which was rejected. The revised prompt requests square-bracket tuple indexing.
- `dyna-model-expect` — Blind answer 5 accepted. 6 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Equal chances average the ready target bonus+.5ready with .5×2=1. Independent grid uses (2bonus+ready+2)/4.
- `dyna-model-terminal` — Blind answer 6 accepted.  Terminal branch target 12; continuing branch target 4. Averaging by .25/.75 yields 6.
- `dyna-model-route` — Confirmed b versus a, c by individual submission. Remote mean .25×10+.75×2=4 is less than 5. Neither midpoint nor best payoff weights outcomes correctly.
- `dyna-loop-basics` — Confirmed a versus b, c by individual submission. Real outcomes train Q directly and refresh the model. Action value and transition reward occupy different tables.
- `dyna-loop-self` — Confirmed b versus a, c by individual submission. Planning can read the increased Q for warm after a simulated build reaches warm; the build reward stays zero.
- `dyna-loop-count` — Blind answer 15 accepted. 12 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Moves direct updates plus moves×draws planning updates; writing the model itself is outside the Q-update count.
- `dyna-loop-repeat` — Blind answer 10 accepted.  Two successive half steps toward the same terminal reward take 4→8→10.
- `dyna-loop-code` — Blind answer 1 accepted.  Executed the packet declarations and applied the specified planning step: model[draw] yields (checked,0); its single successor action is worth 4. The half step gives 1.
- `dyna-loop-carry` — Blind answer 4 accepted.  Submitting first becomes 6. Testing’s target is 3+.5×6=6 and its new value is 4.
- `dyna-stale-basics` — Confirmed c versus a, b by individual submission. With a terminal outcome the model supplies the old reward on every draw, regardless of the real reward or changing Q.
- `dyna-stale-self` — Confirmed a versus b, c by individual submission. A refreshed terminal model predicts immediate reward 8. No future Q and no copying of the interpolated Q are involved.
- `dyna-stale-trace` — Blind answer 4 accepted.  One half step moves 6 toward stale 2, yielding 4.
- `dyna-stale-target` — Blind answer 1 accepted.  Refreshed outcome is nonterminal repair, so the new target 0+.5×2=1 differs from either terminal or stale reward.
- `dyna-stale-refresh` — Blind answer 0 accepted.  Executed declarations, wrote observed under pair and read the second tuple field, obtaining zero. The other search entry remained unchanged.
- `dyna-stale-discover` — Confirmed b versus a, c by individual submission. Only an actual test of the new index reveals its changed payout. Drawing from the old model returns 1 every time.
- `dyna-stale-repeat` — Blind answer 5 accepted. 6 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. After two half-steps residual error is one quarter of start−old_reward. The real reward remains unsampled.
- `dyna-review-single-draw` — Confirmed b versus a, c by individual submission. A single model sample witnesses one possible outcome. It can come from a degenerate or nondegenerate distribution and need not equal the mean.
- `dyna-review-seen-pair` — Confirmed c versus a, b by individual submission. Only quiet/small and busy/large have stored transitions. A state and action seen separately do not make a recorded pair.
- `dyna-review-weighted` — Blind answer 6 accepted.  Uniformly terminal branches remove continuation; .75×8+.25×0=6.
- `dyna-review-stale` — Blind answer 5 accepted.  The direct step refreshes reward to 6 and moves Q 2→4. Planning steps 4→5.
- `dyna-review-model-key` — Blind answer 3 accepted.  Executed the code. The write uses running rather than paused as state; looking up paused/resume still returns reward 3.
- `dyna-review-q-code` — Blind answer 4 accepted.  The script prints 4.0. The successor action gives target 2+.5×8=6 and halfway update from 2.
- `dyna-model-recall-say` — Rubric input (required), output (required). The model step states both input roles and paired outcome. The exemplar uses one immediate reward and one successor.
- `dyna-model-recall-contrast` — Confirmed b versus a, c by individual submission. A distribution model lists possibilities and probabilities. One sample cannot reconstruct that law; Q is just one number.
- `dyna-model-recall-formula` — Independent expression p*x+(1-p)*y accepted. Wrong rule p*y+(1-p)*x rejected. At p=0 output y; at p=1 output x. Reversing branches fails whenever x and y differ and p differs from .5.
- `dyna-loop-recall-say` — Rubric direct (required), plan (required). Direct and planning updates use the same Q-learning arithmetic but obtain outcomes from actual and modeled experience, respectively. Both rubric points are taught and explicit.
- `dyna-loop-recall-contrast` — Confirmed a versus b, c by individual submission. Zero planning draws still allows direct update and real model write. It never uses predicted transitions to refit itself.
- `dyna-loop-recall-formula` — Independent expression n+1 accepted. Wrong rule n rejected. Zero planning gives one update. N planning draws add to this direct count.
- `dyna-stale-recall-say` — Rubric old (required), observe (required). The stale-model example teaches that repeated model queries reuse stored predictions. The exemplar identifies fresh real matched-pair experience as the corrective evidence.
- `dyna-stale-recall-contrast` — Confirmed b versus a, c by individual submission. Changing a Q estimate cannot update the observed transition, and planning cannot discover a new reward from outside the model.
- `dyna-stale-recall-source` — Confirmed c versus a, b by individual submission. Since both outcomes end the episode targets are 6 and 2, independent of current estimate 4.
- `dyna-final` — Rubric real (required), plan (required), stale (required). All three lesson steps support the direct Q and model updates, simulated Q updates and risk of stale targets. The exemplar includes both destinations for a real outcome.

Independent recheck of dyna-model-sample. All accepted bracketed tuple lookup spellings returned (queued,0) for wait and (done,5) for run. The revised prompt defines the dictionary-indexing syntax used in the exercise.
