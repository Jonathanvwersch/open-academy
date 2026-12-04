# Independent answers for sgd-minibatch

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `sgm-average-basics` — b. Differentiate the batch mean loss to obtain mean of per-example gradients.
- `sgm-average-why` — a. Differentiation is linear, preserving the factor 1/2.
- `sgm-average-template` — −3=(2−8)/2.
- `sgm-sum-trap` — c. 5−.1×4=4.6.
- `sgm-update-template` — 3.8. Slopes 6 and −2, average 2.
- `sgm-two-parameters` — d. Mean gradient (2,2); subtract .1 per unit gradient.
- `sgm-epoch-basics` — b. All training examples traversed once.
- `sgm-epoch-why` — c. Prior batch already updated w.
- `sgm-epoch-template` — 24=12/2×4.
- `sgm-short-batch` — d. Batch sizes 4,4,2 yield three updates with final mean (2+6)/2=4.
- `sgm-fresh-slope` — 2.6. Slopes −4,−8 average −6.
- `sgm-shuffle-application` — a. Vary batch composition and update order while preserving labels and parameters.
- `sgm-noise-basics` — c. Difference between sampled and full gradient at fixed parameters.
- `sgm-noise-why` — a. Batch gradient can point away from the full-data optimum.
- `sgm-noise-template` — 5.6=5−.1×(−6).
- `sgm-large-batch-trap` — b. Larger uniform batches tend to reduce variance and increase per-step resource use.
- `sgm-exact-pair` — a. (6−6)/2=0, no move.
- `sgm-timing-application` — a. Compare loss on common data after common elapsed time.
- `sgm-explain-training` — At each step evaluate a subset's example gradients at the same current parameters and subtract their mean times the learning rate. An epoch visits all examples once, usually over several updates, recomputing at the new parameters between batches. A batch gradient can differ from the full gradient and move uphill for the full loss.
- `sgm-recall-batch-say` — Average gradients of selected examples evaluated at current parameters. Move opposite this gradient scaled by learning rate.
- `sgm-recall-batch-contrast` — b. All examples of the same minibatch share unchanged current weights until its gradients are combined.
- `sgm-recall-batch-formula` — w-eta*(g1+g2)/2.
- `sgm-recall-epoch-say` — An epoch covers the entire training data once; update parameters after computing each batch's gradient.
- `sgm-recall-epoch-contrast` — c. Carry forward weights and reshuffle examples.
- `sgm-recall-epoch-formula` — N/m.
- `sgm-recall-noise-say` — Difference between minibatch and full-data gradients at the same parameters. Using the entire dataset eliminates noise from sampling examples.
- `sgm-recall-noise-contrast` — b. Subtracting −2η increases w.
- `sgm-recall-noise-contrast2` — c. Compare full training loss after the same duration.
- `sgd-minibatch-review-opposing` — a. Mean gradient zero implies no change with plain SGD.
