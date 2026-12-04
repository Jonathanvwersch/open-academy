# pretraining grader review

[Recorded blind answers](pretraining-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `pt-training-data-basics` — Submitted a, b, c, d. Only b earned credit. Field review: Ordinary next-token pretraining uses raw cleaned text windows with shifted targets. Curated QA supports subsequent instruction tuning.
- `ptp-data-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Two complete windows of four each give three targets. The remaining three tokens form no complete window here.
- `ptp-token-count-unit` — Submitted a, b, c, d. Only a earned credit. Field review: Training volume is measured in tokenizer outputs; words and documents have variable token lengths.
- `ptp-dedupe-why` — Submitted a, b, c, d. Only b earned credit. Field review: Exact copies overrepresent the same targets and promote memorization.
- `ptp-window-predictions-template` — Blind 1785. Checked 64 legal parameter combinations with adjacent submissions ±0.01 and 64 authored wrong-answer feedback submissions. Field review: 7*(256-1)=1785.
- `ptp-stream-windows-template` — Blind 6. Checked 257 legal parameter combinations with adjacent submissions ±0.01 and 257 authored wrong-answer feedback submissions. Field review: 9+9+4+3 markers=25 tokens, hence six complete windows of four.
- `ptp-end-token` — Submitted a, b, c, d. Only a earned credit. Field review: A document marker supplies a boundary in a packed stream without forcing the next document to fill a new window.
- `ptp-filter-spam` — Submitted a, b, c, d. Only a earned credit. Field review: The training objective rewards predictions on the supplied distribution, so spam can consume compute and skew learning.
- `ptp-robot-logs` — Submitted a, b, c, d. Only a earned credit. Field review: Repeating one transcript increases its weight without increasing diversity; its absence from evaluation rules out the claimed overlap.
- `pt-training-compute-basics` — Submitted a, b, c, d. Only a earned credit. Field review: 6PD approximates dominant training operations, whereas elapsed time additionally depends on achieved hardware throughput.
- `ptp-compute-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Forward multiply-add costs two FLOPs and backward weight and activation derivatives together cost about four.
- `ptp-backward-cost` — Submitted a, b, c. Only a earned credit. Field review: Backprop must compute gradients with respect to the inputs as well as weights to propagate signals to preceding layers.
- `ptp-double-tokens` — Submitted a, b, c, d. Only b earned credit. Field review: At fixed P the estimate is linear in D.
- `ptp-compute-template` — Blind 36. Checked 81 legal parameter combinations with adjacent submissions ±0.01 and 162 authored wrong-answer feedback submissions. Field review: 6*6e8*1e10=3.6e19, or 36 units of 1e18.
- `ptp-forward-only` — Blind 14. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Forward-only costs about 2P=14 billion FLOPs.
- `ptp-gpu-days-template` — Blind 6.9. Checked 9 legal parameter combinations with adjacent submissions ±0.1 and 18 authored wrong-answer feedback submissions. Unrounded calculation received credit on 0/9 cases. Field review: 6e21/(100*1e14)=600000 seconds, 6.9444 days.
- `ptp-compare-runs` — Submitted a, b, c, d. Only c earned credit. Field review: Both parameter-token products equal 1e20, so dominant training FLOPs match.
- `ptp-robot-compute` — Blind 120. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: 6*5e8*4e10=1.2e20.
- `pt-scaling-laws-basics` — Submitted a, b, c, d. Only a earned credit. Field review: A fitted law predicts aggregate held-out loss trends over scale, whereas operations and hardware time use other models.
- `ptp-scaling-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Substituting 20P for D gives C=120P squared.
- `ptp-smaller-drops` — Submitted a, b, c, d. Only b earned credit. Field review: A fixed percentage decrease of a smaller base has a smaller absolute size.
- `ptp-scaling-template` — Blind 3.65. Checked 15 legal parameter combinations with adjacent submissions ±0.01 and 30 authored wrong-answer feedback submissions. Unrounded calculation received credit on 15/15 cases. Field review: 4.5*.9^2=3.645, which rounds to 3.65 with conventional decimal half-up rounding.
- `ptp-tokens-per-param-template` — Blind 200. Checked 15 legal parameter combinations with adjacent submissions ±0.01 and 15 authored wrong-answer feedback submissions. Field review: Twenty tokens per parameter gives 200 billion for ten billion weights.
- `ptp-straight-line` — Submitted a, b, c, d. Only a earned credit. Field review: Log-log linearity means equal proportional compute steps give a constant multiplicative loss change in the fitted range.
- `ptp-budget-split-template` — Blind 6. Checked 9 legal parameter combinations with adjacent submissions ±0.01 and 9 authored wrong-answer feedback submissions. Field review: sqrt(43.2e16/120)=6e7.
- `ptp-why-overtrain` — Submitted a, b, c, d. Only a earned credit. Field review: More training tokens can improve a smaller, cheaper-to-serve model enough to justify extra training.
- `ptp-scaling-limits` — Submitted a, b, c, d. Only b earned credit. Field review: Scaling laws can estimate loss improvement, without predicting exact skills or memorized strings.
- `pt-training-pipeline-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Prepare text, tokenize, pretrain, then post-train with evaluation throughout.
- `ptp-pipeline-self-explain` — Submitted a, b, c, d. Only a earned credit. Field review: Equal P and equal compute per token leave the ratio of token counts.
- `ptp-base-model` — Submitted a, b, c, d. Only b earned credit. Field review: Next-token prediction learns plausible continuations of the prompt without specifically enforcing concise assistant answers.
- `ptp-checkpoints` — Submitted a, b, c, d. Only a earned credit. Field review: Checkpoints preserve state so training can resume after interruption.
- `ptp-fine-tune-ratio-template` — Blind 50000. Checked 4 legal parameter combinations with adjacent submissions ±0.01 and 8 authored wrong-answer feedback submissions. Field review: 2e12/(8e4*500)=50000.
- `ptp-which-stage` — Submitted a, b, c, d. Only c earned credit. Field review: Following a request and answering directly is a post-training behavioral target.
- `ptp-test-leak` — Submitted a, b, c, d. Only a earned credit. Field review: Training on the questions and answers lets memorization inflate an estimate intended for unseen questions.
- `ptp-robot-pipeline` — Submitted a, b, c, d. Only a earned credit. Field review: Large raw text supports base pretraining; the curated demonstrations support instruction post-training.
- `pt-explain-pipeline` — Required tokens, pretraining, post-training. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The self-supervised target comes from the same text; assistant behavior uses a subsequent objective and data.
- `pt-recall-data-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: One blocked window boundary can remove a training target under the stated convention.
- `pt-recall-data-contrast` — Submitted a, b, c. Only a earned credit. Field review: Repeated passages receive excessive weight and become easier to memorize.
- `pt-recall-data-formula` — Accepted T-1 and (T-1)+0. Rejected T. Field review: The last token has no in-window successor.
- `pt-recall-compute-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The units are FLOPs and the approximation omits overheads.
- `pt-recall-compute-contrast` — Submitted a, b, c. Only c earned credit. Field review: Half D offsets double P in the product.
- `pt-recall-compute-formula` — Accepted 6*P*D and (6*P*D)+0. Rejected 2*P*D. Field review: Forward about 2PD and backward about 4PD.
- `pt-recall-scaling-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The prediction is an empirical estimate rather than a guarantee of skills.
- `pt-recall-scaling-contrast` — Submitted a, b, c. Only b earned credit. Field review: Tokens per parameter links model size and token count for a given compute budget.
- `pt-recall-scaling-formula` — Accepted L0*0.9^k and (L0*0.9^k)+0. Rejected L0-0.1*k. Field review: Apply the same multiplicative factor k times.
- `pt-recall-pipeline-say` — Required definition, meaning. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The second stage shapes assistant behavior without replacing the initial text-learning stage.
- `pt-recall-pipeline-contrast` — Submitted a, b, c. Only a earned credit. Field review: Evaluation on held-out development examples measures progress without updating weights on those examples.
- `pt-recall-pipeline-formula` — Accepted Dpre/Dfine and (Dpre/Dfine)+0. Rejected Dfine/Dpre. Field review: The common factor 6P cancels between stages.

The revised compute stem supplies 6 FLOPs per parameter per training token. With 600 million parameters and 10 billion tokens, this gives 36 in the stated units of 10^18 FLOPs. The revised budget stem supplies the same coefficient along with D=20P. A budget of 43.2 × 10^16 FLOPs thus gives P=sqrt(C/120)=6 × 10^7 and the response is 6. Both examples can now be solved from the displayed quantities and units alone.

Independent grader check of pretraining diagnostics. At c=6, the 100-GPU estimate gives 6.9 days. Both the hours value 166.7 and the single-device days 694.4 reached authored feedback. At initial loss 3 and three tenfold steps, 2.19 passed and the subtractive 1.80 reached the diagnostic. At a=6, 6 passed and 26.83, the result of omitting the 20 in the token budget, reached the corresponding explanation.
