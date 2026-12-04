# sft grader review

[Recorded blind answers](sft-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `lab-post-training-mask-dilution` — Submitted a, b, c. Only a earned credit. Field review: The buggy denominator includes newly added prompt positions, while its positive loss numerator is fixed.
- `sft-pairs-basics` — Submitted a, b, c. Only a earned credit. Field review: SFT updates an existing model using demonstrations of the desired response conditioned on the prompt.
- `sft-pair-self-explain` — Submitted a, b, c. Only a earned credit. Field review: At inference the last role marker starts the model's turn. The desired answer is a training target, not a hidden inference input.
- `sft-role-boundary` — Submitted a, b, c. Only b earned credit. Field review: The template places mat between the assistant and end markers, separating it from the prompt.
- `sft-format-versus-training` — Submitted a, b, c. Only a earned credit. Field review: Formatting transforms examples but does not update model parameters.
- `sft-behaviour-change` — Submitted a, b, c. Only a earned credit. Field review: Demonstrations directly reward the desired answer tokens given a request while retaining the next-token objective.
- `sft-bad-demonstration` — Submitted a, b, c. Only a earned credit. Field review: Loss against wrong labels rewards reproducing them. Held-out checks and corrected demonstrations test the desired behavior.
- `sft-new-task` — Submitted a, b, c. Only a earned credit. Field review: Match the maintenance domain, requested numbered response format and correct task-specific content.
- `sft-mask-basics` — Submitted a, b, c. Only a earned credit. Field review: The mask weights target losses, not which tokens the model can attend to.
- `sft-mask-self-explain` — Submitted a, b, c. Only a earned credit. Field review: The loss averages only the two selected answer targets even though the prompt remains visible.
- `sft-first-response` — Submitted a, b, c. Only a earned credit. Field review: The target-aligned mask selects sat and on, the final two tokens.
- `sft-mask-mean-template` — Blind 0.3. Checked 24 legal parameter combinations with adjacent submissions ±0.01 and 48 authored wrong-answer feedback submissions. Field review: (.2+.4)/2=.3 independent of all prompt losses.
- `sft-mask-code` — Accepted blind len and equivalent  len . Rejected sum. All 1 authored spellings accepted. Field review: The nonempty selected list has one entry per counted target. Executed all 1 accepted spellings in Python. Each produced mean 5 for losses [2,4,9].
- `sft-shifted-targets` — Submitted a, b, c. Only a earned credit. Field review: Positions 2 and 3 predict the first and second response tokens. Counting by input roles misses the boundary.
- `sft-empty-mask` — Submitted a, b, c. Only a earned credit. Field review: No counted targets gives 0/0. Silently returning zero would treat an undefined sample as a perfect one.
- `sft-context-still-learns` — Submitted a, b, c. Only a earned credit. Field review: Response losses backpropagate through context-dependent computations that process prompt tokens.
- `sft-explain-training` — Required sft-target-mask, mean, sft-prompt-context. Optional empty. Submitted all required rows, each single omission, and no rows. Field review: The mask follows target role and includes the ending marker by the convention in the stem.
- `sft-recall-examples-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: This is supervised imitation of examples, distinct from formatting the dataset.
- `sft-recall-examples-contrast` — Submitted a, b, c. Only a earned credit. Field review: Weight updates train the model. Markup and checkpointing alone do not change learned parameters.
- `sft-recall-examples-contrast2` — Submitted a, b, c. Only c earned credit. Field review: Role tokens identify speaker boundaries. The target mask separately specifies which loss terms count.
- `sft-recall-mask-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The denominator and conditioning history serve different purposes.
- `sft-recall-mask-contrast` — Submitted a, b, c. Only b earned credit. Field review: The target is the first answer token, so the prediction made from the final prompt position is scored.
- `sft-recall-mask-formula` — Accepted number of response targets and sum of the binary mask. Rejected all targets. Field review: A binary mask selects one term per one, so its sum is the denominator.
