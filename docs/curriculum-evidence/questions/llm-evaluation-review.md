# llm-evaluation grader review

[Recorded blind answers](llm-evaluation-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `lab-post-training-held-out-claim` — Submitted a, b, c. Only a earned credit. Field review: The matched eight-prompt comparison establishes a change from 0/8 to 8/8 only on those echo prompts under exact match.
- `lev-benchmark-basics` — Submitted a, b, c. Only a earned credit. Field review: Fixed tasks and scoring rules define a benchmark and permit repeatable comparisons.
- `lev-benchmark-why` — Submitted a, b, c. Only b earned credit. Field review: The separate fresh subset removes four previously seen items from the reported estimate.
- `lev-contamination-route` — Submitted a, b, c. Only c earned credit. Field review: Training exposure via fine-tuning, including close copies, can raise benchmark performance by memorization.
- `lev-accuracy-template` — Blind 20. Checked 12 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: 2 correct among 10 fresh prompts gives 20 percent, independent of seen-item accuracy.
- `lev-clean-claim` — Submitted a, b, c. Only a earned credit. Field review: Removing known exact matches does not detect paraphrases or unknown overlap.
- `lev-clean-design` — Submitted a, b, c. Only b earned credit. Field review: Fresh representative items withheld from development preserve independence after model selection.
- `lev-domain-limit` — Submitted a, b, c. Only c earned credit. Field review: A reading benchmark does not measure SQL generation directly, which can be checked on representative database tasks and execution results.
- `lev-pairwise-basics` — Submitted a, b, c. Only b earned credit. Field review: A pairwise judgment compares two outputs on the same prompt under one rubric.
- `lev-pairwise-why` — Submitted a, b, c. Only a earned credit. Field review: All four final outcomes count in the denominator, including ties and losses.
- `lev-win-template` — Blind 50. Checked 25 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: 100*(5+.5*0)/10=50.
- `lev-drop-ties` — Submitted a, b, c. Only c earned credit. Field review: Both rules give .5 for this symmetric record, but dropping ties changes the denominator and generally changes the score.
- `lev-both-wrong` — Submitted a, b, c. Only b earned credit. Field review: Preference between two false answers shows relative judgment, not absolute accuracy.
- `lev-opponent` — Submitted a, b, c. Only a earned credit. Field review: Win rates depend on opponents, prompts and judging rules, so neither a new model nor a new domain is covered.
- `lev-report-counts` — Submitted a, b, c. Only c earned credit. Field review: Four ties give the same half-credit total as two wins and two losses, hiding different outcome distributions.
- `lev-judge-basics` — Submitted a, b, c. Only b earned credit. Field review: Position bias means quality judgments depend on displayed side or order. Length and model-name bias have different causes.
- `lev-judge-why` — Submitted a, b, c. Only a earned credit. Field review: Left denotes a different model after swapping; selecting Left twice produces disagreement in model identity.
- `lev-swap-map` — Submitted a, b, c. Only c earned credit. Field review: Right initially and Left after swapping both select A.
- `lev-unresolved` — Submitted a, b, c. Only b earned credit. Field review: One prompt has one pending decision. A win plus a tie requires adjudication under this protocol.
- `lev-length-bias` — Submitted a, b, c. Only a earned credit. Field review: Order consistency cannot detect a shared bias toward verbosity in both presentations.
- `lev-order-design` — Submitted a, b, c. Only c earned credit. Field review: Blinding and randomizing then swapping distinguishes order effects; map each vote to model identity and adjudicate one outcome.
- `lev-agreement-limit` — Submitted a, b, c. Only b earned credit. Field review: Passing the swap check on these pairs leaves other biases and future order effects untested.
- `lev-explain-evaluation` — Required clean-tasks, fresh-tasks, defined-score. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The denominator includes resolved ties; held-out matching prompts let the preference refer to the same comparison.
- `lev-recall-clean-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Overlap can arise before or after pretraining.
- `lev-recall-clean-contrast` — Submitted a, b, c. Only a earned credit. Field review: Use one group for model choices and reserve another solely for final evaluation.
- `lev-recall-clean-formula` — Accepted C/Q and (C/Q)+0. Rejected Q/C. Field review: Correct answers divided by all scored questions gives accuracy.
- `lev-recall-pairwise-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: A loss earns zero while remaining in the denominator.
- `lev-recall-pairwise-contrast` — Submitted a, b, c. Only c earned credit. Field review: The score describes relative wins against this opponent with half credit for ties.
- `lev-recall-pairwise-formula` — Accepted (WA+D/2)/P and ((WA+D/2)/P)+0. Rejected (WA+D)/P. Field review: Count all resolved prompts, including losses and draws, once.
- `lev-recall-judge-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: An order disagreement calls for adjudication under the protocol.
- `lev-recall-judge-contrast` — Submitted a, b, c. Only b earned credit. Field review: An independent human can identify shared length bias even among consistently ordered verdicts.
- `lev-recall-judge-contrast2` — Submitted a, b, c. Only a earned credit. Field review: Withhold model names; identical rubrics or swapping order by themselves do not mask identity labels.

Independent correction recheck of `lev-accuracy-template.tolerance` and `lev-win-template.tolerance`. Compared production instantiation and grading to independent counts for all 12 and 25 draws respectively. Accuracy was 10 times the fresh correct count; one win contributed 10 percentage points and one tie 5. Each exact percentage passed and both offsets ±0.005 failed on every draw. Seen questions contribute to neither accuracy count, while losses remain in the win-rate denominator.
