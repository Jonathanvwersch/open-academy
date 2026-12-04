# Independent answers for svm

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `svm-score-basics` — b. Signed distance is negative iff y z<0.
- `svm-score-self` — b. The normal has norm two, giving score change per perpendicular unit.
- `svm-score-distance-template` — 2.2=(15+20−24)/5.
- `svm-score-rescale` — b. Positive scaling cancels in yz/||w||.
- `svm-score-wrong-side` — −0.5. z=2, yz=−2, norm 4.
- `svm-score-transfer` — a. Distances 1.5 and 2, respectively.
- `svm-hard-basics` — c. The smallest signed distance constrains all examples.
- `svm-hard-self` — a. Oppositely classified endpoints force a continuous affine score to cross zero on the segment.
- `svm-hard-gap-template` — 4. Closest opposite features 2 and 10 give midpoint 6 and half-gap 4.
- `svm-hard-feasibility` — b. Score −.5 gives y z=.5 below 1 despite correct sign.
- `svm-hard-width` — 4=1/.25.
- `svm-hard-transfer` — a. Same feature score cannot have yz≥1 for both opposite signs.
- `svm-soft-basics` — b. On correct side 0<yz<1 still incurs positive shortfall.
- `svm-soft-self` — c. Shared score but opposite y changes signed margin.
- `svm-soft-hinge-template` — 10=1−(−1)(2×5−1).
- `svm-soft-c-tradeoff` — c. C weights hinge shortfalls.
- `svm-soft-inside` — 0.75=1−.25.
- `svm-soft-transfer` — b. Larger C favors A's smaller total hinge more strongly.
- `svm-score-review` — a. Fixed denominator means distances are in a 1:2 ratio.
- `svm-hard-review` — 4=2/.5.
- `svm-hard-review-support` — b. A point past its own edge obeys the existing constraints. Adding a constraint cannot increase the original optimum.
- `svm-soft-review` — 3. Loss terms 0,.5,2.5.
- `svm-explain-boundary` — Separate all training classes and maximize minimum perpendicular distance to the boundary. Nearest training examples touch the edges and limit that distance. Soft-margin training allows violations and trades their hinge-loss penalty against squared weight norm, including for inseparable classes.
- `svm-score-recall-say` — Signed perpendicular distance to the boundary, positive on correct side, negative on wrong side, zero at boundary.
- `svm-score-recall-contrast` — c. Positive scaling multiplies yz but preserves hyperplane and perpendicular distance.
- `svm-score-recall-formula` — m/r.
- `svm-hard-recall-say` — Separate all labeled training examples correctly and maximize the minimum distance of any example to the boundary.
- `svm-hard-recall-contrast` — b. Soft margin permits penalized shortfalls.
- `svm-hard-recall-formula` — 1.
- `svm-soft-recall-say` — The squared norm penalizes large weights, favoring a wider unit-margin band. C times the sum of hinge losses charges margin shortfalls including wrong-side predictions.
- `svm-soft-recall-contrast` — b. max(0,1−m) is zero exactly for m≥1.
- `svm-soft-recall-formula` — max(0,1-m).
