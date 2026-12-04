# experimental-design assessment review

Common metric, data split, tuning budget and intervention held fixed as indicated in each exercise. Arithmetic below is independent of the authored keys.

- `ed-baseline-basics` · options, solution — Comparator evaluated by a common metric. Submitted blind response to the grader: 1.
- `edp-baseline-self-explain` · options, solution — Prior best is the stronger comparator; a gain over the mean alone can coexist with a loss to prior best. Submitted blind response to the grader: 1.
- `edp-which-baseline` · options, solution — Same test cases needed to compare against the existing method. Submitted blind response to the grader: 1.
- `edp-mean-baseline-template` · common_wrong, solution, answer_expr — Training mean 450; validation errors 10 and −20; (100+400)/2. Submitted blind response to the grader: 1. All 20 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `edp-improvement-template` · common_wrong, solution, answer_expr — 450−400. Submitted blind response to the grader: 1. All 330 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `edp-percent` · common_wrong, solution, answer — (250−200)/250×100. Submitted blind response to the grader: 1.
- `edp-weak-baseline` · options, solution — 450 exceeds 420 even though 450/2250=0.2. Submitted blind response to the grader: 1.
- `edp-robot-baseline` · options, solution — Simple and strongest currently available baselines, same held-out requests. Submitted blind response to the grader: 1.
- `edp-recall-baseline-say` · solution, rubric, exemplar — Benchmarks measure different kinds of gain. Compared the prompt, each criterion and exemplar with the blind explanation.
- `edp-recall-baseline-contrast` · options, solution — Baseline. Submitted blind response to the grader: 1.
- `edp-recall-baseline-formula` · solution, variables, answer — Relative error reduction. Submitted blind response to the grader: 1.
- `ed-one-change-basics` · options, solution — Vary the factor studied with comparable data and training conditions. Submitted blind response to the grader: 1.
- `edp-one-change-self-explain` · options, solution — Match training budget and tuning to isolate the contribution of inputs. Submitted blind response to the grader: 1.
- `edp-fair-run` · options, solution — Adding age is the sole planned intervention. Submitted blind response to the grader: 1.
- `edp-fair-gain-template` · common_wrong, solution, answer_expr — 450−410. Submitted blind response to the grader: 1. All 137 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `edp-two-changes` · common_wrong, solution, answer — 600−560 while training duration is unchanged. Submitted blind response to the grader: 1.
- `edp-tune-which-set` · options, solution — Select on validation then use the held-out test for the chosen model. Submitted blind response to the grader: 1.
- `edp-extra-tuning` · options, solution — Give both comparable search budgets. Submitted blind response to the grader: 1.
- `edp-robot-control` · options, solution — Control the day and the evaluation set while varying query length. Submitted blind response to the grader: 1.
- `edp-recall-control-say` · solution, rubric, exemplar — Controlled comparison. Compared the prompt, each criterion and exemplar with the blind explanation.
- `edp-recall-control-contrast` · options, solution — Confounded comparison cannot isolate the individual effects. Submitted blind response to the grader: 1.
- `edp-recall-control-contrast-tune` · options, solution — Validation data. Submitted blind response to the grader: 1.
- `ed-ablation-basics` · options, solution — Remove a part and compare with the complete method. Submitted blind response to the grader: 1.
- `edp-ablation-self-explain` · options, solution — Compare same pipeline with just the named input removed. Submitted blind response to the grader: 1.
- `edp-rise-template` · solution, answer_expr — 370−360. Submitted blind response to the grader: 1. All 36 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `edp-most-important` · options, solution — Removal raises error by 60 vs 5 or 30. Submitted blind response to the grader: 1.
- `edp-design-ablation` · options, solution — Three leave-one-part-out runs from the full configuration. Submitted blind response to the grader: 1.
- `edp-ablation-from-errors` · common_wrong, solution, answer — (400+400+900+100)/4−400. Submitted blind response to the grader: 1.
- `edp-rise-near-zero` · options, solution — A small increase suggests limited marginal benefit given the remaining inputs and this sample. Submitted blind response to the grader: 1.
- `edp-switch-off-step` · options, solution — Compare same first stage and validation with vs without second stage. Submitted blind response to the grader: 1.
- `edp-recall-ablation-say` · solution, rubric, exemplar — Conditional contribution. Compared the prompt, each criterion and exemplar with the blind explanation.
- `edp-recall-ablation-contrast` · options, solution — Specifically a feature ablation; the ablated version can also serve as a baseline, so “baseline comparison” is broadly defensible. Submitted blind response to the grader: 1.
- `edp-recall-ablation-formula` · solution, variables, answer — Ablated minus full error. Submitted blind response to the grader: 1.
- `ed-seeds-basics` · options, solution — Seed initializes the pseudorandom stream; same generator and sequence of calls can repeat it. Submitted blind response to the grader: 1.
- `edp-seeds-self-explain` · options, solution — Consistent sign on all three paired differences rather than two. Submitted blind response to the grader: 1.
- `edp-spread-template` · solution, answer_expr — 420−330. Submitted blind response to the grader: 1. All 125 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `edp-gap-template` · solution, answer_expr — Differences 45,15,30 average 30. Submitted blind response to the grader: 1. All 25 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `edp-believe-gap` · options, solution — B minus A 10,−30,−10 averages −10. Submitted blind response to the grader: 1.
- `edp-best-seed` · options, solution — Use matched seeds and show variation; picking only best run is biased. Submitted blind response to the grader: 1.
- `edp-final-test` · options, solution — Fix all choices before evaluating held-out test. Submitted blind response to the grader: 1.
- `edp-robot-seeds` · options, solution — 8,8,8,12 average 9 all positive. Submitted blind response to the grader: 1.
- `edp-recall-seeds-say` · solution, rubric, exemplar — Variability and matched runs. Compared the prompt, each criterion and exemplar with the blind explanation.
- `edp-recall-seeds-contrast` · options, solution — Dispersion across seeds. Submitted blind response to the grader: 1.
- `edp-recall-seeds-formula` · solution, variables, answer — Means over paired seeds. Submitted blind response to the grader: 1.
- `ed-explain` · solution, rubric, exemplar — Factor isolation and independent test. Compared the prompt, each criterion and exemplar with the blind explanation.

Independent recheck of `edp-recall-ablation-contrast.prompt/options[a,b,c]`. Removing age is feature ablation; both runs still use validation error, which rules out a metric change. The controlled retraining makes no choice among hyperparameters. Only a names the specified intervention.

After the blind solve, revised edp-recall-ablation-contrast. The old alternative could describe the same experiment because an ablated model can serve as a baseline. Comparing the same validation error after removing an input is an ablation, and does not change the metric. The revised prompt and option distinguish these claims.
