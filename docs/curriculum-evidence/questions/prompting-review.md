# prompting grader review

[Recorded blind answers](prompting-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `pr-task-basics` — Submitted a, b, c. Only a earned credit. Field review: A prompt arranges input text so the model continuation performs the task. Training and architectural changes are separate.
- `pr-task-self-explain` — Submitted a, b, c. Only a earned credit. Field review: Ending immediately at Sentiment: makes the next predicted tokens occupy the answer slot.
- `pr-task-zero-shot-identify` — Submitted a, b, c. Only a earned credit. Field review: The instruction and unsolved translation leave zero solved examples and no gradient update.
- `pr-task-where-to-end` — Submitted a, b, c. Only a earned credit. Field review: Provide Japan as the known country and leave the Capital field empty.
- `pr-task-weights-change` — Submitted a, b, c. Only a earned credit. Field review: Prediction changes the input context but performs no gradient descent on the weights.
- `pr-task-greedy` — Accepted positive and  positive . Rejected negative. Field review: .45 is the largest probability and all other unlisted tokens together have only .05.
- `pr-task-ambiguous` — Submitted a, b, c. Only a earned credit. Field review: The generic summarization instruction supplies neither table schema nor output examples.
- `pr-few-basics` — Submitted a, b, c. Only a earned credit. Field review: Solved demonstrations plus a new input define few-shot inference.
- `pr-few-self-explain` — Submitted a, b, c. Only a earned credit. Field review: The budget must leave room for the generated completion in the same context limit.
- `pr-few-count-k` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Three solved translations appear between the instruction and the unfinished cheese query.
- `pr-few-budget-template` — Blind 7. Checked 20480 legal parameter combinations with adjacent submissions ±0.01 and 40960 authored wrong-answer feedback submissions. Field review: floor((102-10-30-4)/8)=7 demonstrations.
- `pr-few-icl-vs-training` — Submitted a, b, c. Only a earned credit. Field review: Only B uses loss and gradient descent; A temporarily conditions an unchanged model.
- `pr-few-format` — Submitted a, b, c. Only a earned credit. Field review: Consistently number-only demonstration completions model the desired format.
- `pr-few-persist` — Submitted a, b, c. Only a earned credit. Field review: Without history the next request has neither examples in context nor updated weights.
- `pr-few-sql` — Submitted a, b, c. Only a earned credit. Field review: Present schema and solved question/SQL examples in the input, then leave the new SQL completion blank.
- `pr-score-basics` — Submitted a, b, c. Only a earned credit. Field review: Score each listed option by the model's conditional probabilities; a free continuation is unnecessary.
- `pr-score-self-explain` — Submitted a, b, c. Only a earned credit. Field review: Sequence products multiply factors at most one and can favor shorter strings, motivating comparison by average log probability.
- `pr-score-label-words` — Submitted a, b, c. Only a earned credit. Field review: True and False are natural class names and do not require arbitrary code mappings.
- `pr-score-product-template` — Blind 0.14. Checked 64 legal parameter combinations with adjacent submissions ±0.01 and 128 authored wrong-answer feedback submissions. Field review: Conditional path probability .7*.2.
- `pr-score-rules-disagree` — Submitted a, b, c, d. Only a earned credit. Field review: A's .3 exceeds B's .24 product, but B's geometric mean sqrt(.24) exceeds .3.
- `pr-score-average-template` — Blind -0.98. Checked 30 legal parameter combinations with adjacent submissions ±0.01 and 60 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/30 cases. Field review: ln(.14)/2=-.98306.
- `pr-score-no-fit` — Submitted a, b, c. Only a earned credit. Field review: Forced choice takes the higher available candidate, with no abstention or password label in the specified rule.
- `pr-score-code-names` — Submitted a, b, c. Only a earned credit. Field review: Each extra token contributes another probability factor at most one, penalizing the raw joint score for longer candidate descriptions.
- `pr-limits-basics` — Submitted a, b, c. Only a earned credit. Field review: Example order can change an untrained model's contextual predictions.
- `pr-limits-self-explain` — Submitted a, b, c. Only a earned credit. Field review: Without caching, all 500 prompt tokens are processed for each independent review.
- `pr-limits-cost-template` — Blind 144000. Checked 315 legal parameter combinations with adjacent submissions ±0.01 and 630 authored wrong-answer feedback submissions. Field review: 600*(200+40)=144000 input tokens.
- `pr-limits-same-examples` — Submitted a, b, c. Only a earned credit. Field review: Reusing demonstrations for test accuracy leaks the labels, so fresh reviews are needed.
- `pr-limits-contamination` — Submitted a, b, c. Only a earned credit. Field review: Training contamination makes recall of public answers a possible explanation for high test accuracy.
- `pr-limits-random-labels` — Submitted a, b, c. Only a earned credit. Field review: Preserved accuracy with randomized labels suggests structure beyond correct pairings matters; it does not settle what is learned or make demonstrations universally dispensable.
- `pr-limits-order-fix` — Submitted a, b, c. Only a earned credit. Field review: Choose order on development data and assess it once on a held-out set to avoid bias.
- `pr-limits-choose` — Submitted a, b, c. Only a earned credit. Field review: Fine-tuning can learn from all 50000 labels via parameter updates and need not repeat demos for the two million predictions.
- `pr-explain-prompt` — Required few-shot, scoring, weakness. Optional no-update. Submitted all required rows, each single omission, and no rows. Field review: The paired examples guide fixed weights; held-out evaluation distinguishes order sensitivity from overfitting prompt design.
- `pr-review-icl-when` — Submitted a, b, c. Only a earned credit. Field review: Demonstrations affect the forward computation that predicts the new answer.
- `pr-review-gpt3-scale` — Submitted a, b, c. Only a earned credit. Field review: On these fixed TriviaQA settings adding in-context examples raised accuracy without parameter training; no universal gain follows.
- `pr-review-prompt-code` — Accepted 6 and  6 . Rejected 5. Field review: Each of two solved examples contributes two lines and the final unsolved question contributes two. Python replay printed 6 on the supplied inputs.
- `pr-review-score-code` — Accepted of course and  of course . Rejected yes. Field review: Mean log(.5) exceeds log(.2), so the else branch prints of course. Python replay printed of course on the supplied inputs.
- `pr-review-date-format` — Submitted a, b, c. Only a earned credit. Field review: Showing examples in one canonical date format directly communicates the intended output form.
- `pr-review-classify-email` — Submitted a, b, c. Only a earned credit. Field review: .3 for spam exceeds .6*.4=.24, so raw joint probability explains the choice.
- `pr-recall-task-say` — Required definition, weights. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The next predicted tokens occupy the answer slot.
- `pr-recall-task-contrast` — Submitted a, b, c. Only a earned credit. Field review: Zero-shot supplies an instruction and target input without example solutions.
- `pr-recall-task-contrast2` — Submitted a, b, c. Only a earned credit. Field review: Stop where the model should start generating the answer.
- `pr-recall-few-say` — Required definition, weights. Optional none. Submitted all required rows, each single omission, and no rows. Field review: A future request without the context does not inherit example-specific parameter updates.
- `pr-recall-few-contrast` — Submitted a, b, c. Only a earned credit. Field review: Few-shot prompting uses labeled examples in the forward context.
- `pr-recall-few-formula` — Accepted the context window length and context window size. Rejected vocabulary size. Field review: The instruction, all demonstrations, query and reserved output must fit the token limit.
- `pr-recall-score-say` — Required definition, length. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The average is a per-token log score; the sum is log sequence probability.
- `pr-recall-score-contrast` — Submitted a, b, c. Only a earned credit. Field review: Averaging token log probabilities measures the log geometric-mean probability.
- `pr-recall-score-formula` — Accepted (ln(p)+ln(q))/2 and ((ln(p)+ln(q))/2)+0. Rejected ln(p*q). Field review: Two conditional next-token log probabilities enter with equal weight.
- `pr-recall-limits-say` — Required weakness, check. Optional none. Submitted all required rows, each single omission, and no rows. Field review: This separates prompt selection from final measurement.
- `pr-recall-limits-contrast` — Submitted a, b, c. Only a earned credit. Field review: The same examples in a different order isolate order sensitivity.
- `pr-recall-limits-contrast2` — Submitted a, b, c. Only a earned credit. Field review: Uncached inference must process the entire common instruction and demonstrations for every item.

Independent correction recheck of `pr-limits-cost-template.tolerance`. Across all 315 legal (n,p,m) triples the production grader accepted n·p+n·m, counting the repeated prompt and each message, and rejected both ±0.25-token offsets. With n=100,p=200,m=20 this yields exactly 22,000.
