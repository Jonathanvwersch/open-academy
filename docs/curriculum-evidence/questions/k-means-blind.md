# Independent answers for k-means

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `km-score-objective` — b. Minimize sum of squared Euclidean distances to assigned centres.
- `km-score-why-square` — a. (0−1)²=1.
- `km-score-template` — 64. Each of the four points is distance 4 from its mean.
- `km-score-vector` — 26. Each vector gives 2²+3²=13.
- `km-score-labels` — c. Train on labels as prediction targets.
- `km-update-mean` — c. Minimize local SSE with the coordinatewise mean.
- `km-update-why-assign-first` — a. Membership is set using current centres before recomputing means.
- `km-update-tie-code` — 4. 6 ties and joins 2, whose mean with 6 is four.
- `km-update-vector` — 2. Middle vector is equidistant with squared distances 20 each; first group mean (1,2).
- `km-update-code` — sum(group) / len(group).
- `km-runs-choose` — b. Minimize final distortion.
- `km-runs-why-stable` — c. Same assigned examples imply the same averages.
- `km-runs-stop-code` — old == new.
- `km-runs-compare-vectors` — 4. A has four squared distances 1; B four squared distances 4.
- `km-runs-claim` — a. B witnesses a lower attainable objective while A is a fixed point.
- `km-review-zero` — b. Every nonnegative term must be zero.
- `km-review-unchanged-score` — c. At fixed centres the moved point's squared distance is identical.
- `km-review-pairwise` — 36. Ordered sums 0+36+36+0 divided by 2.
- `km-review-update-cost` — 2. Old SSE 1+9=10, mean 3 gives 4+4=8.
- `km-review-update-code` — 8. 7 and 9 form the second group.
- `km-review-score-code` — 10. First group contributes 2 and second 8.
- `km-recall-score-explain` — Each point contributes squared Euclidean distance to its assigned centroid. Sum over all points.
- `km-recall-score-contrast` — c. Distortion sums the pointwise contributions.
- `km-recall-score-formula` — (x-m)^2+(y-m)^2.
- `km-recall-update-explain` — Assign each point to a nearest current centre, then replace each centre by the coordinatewise mean of its assigned points.
- `km-recall-update-contrast` — a. Assignment minimizes distance over fixed centres.
- `km-recall-update-formula` — (a+b)/2.
- `km-recall-runs-explain` — Different starts can yield different stable partitions or distortions. Compare completed runs for the same data/k and keep one with lowest distortion.
- `km-recall-runs-contrast` — b. If reassignment preserves membership, recomputed means stay fixed too.
- `km-recall-runs-claim` — a. Assigning nearest centres then updating to group means can only preserve or lower distortion, since each minimizes with the other fixed.
- `km-explain` — Score by sum of squared distances to assigned group means. Assign points to nearest current centres, then update each to its assigned points' mean. Repeating from different starts can give distinct fixed points; choose the converged run with lowest distortion on the same data.
