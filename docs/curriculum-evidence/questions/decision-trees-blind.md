# Independent answers for decision-trees

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `dt-follow-basics` — path. Each visited test selects the next node.
- `dt-follow-worked` — equal. Second threshold is ≤3 so 3 goes left.
- `dt-follow-python` — standard. 2<=2 returns immediately.
- `dt-follow-mean-template` — 9. Left contains durations 6,12 and mean 9.
- `dt-follow-triage-label` — quota. Three retries go right with label counts 0,2,1.
- `dt-follow-mean` — 4. Go right then left. Targets 6,10 average 8, so (8−10)²=4.
- `dt-split-basics` — low. Parent entropy is constant; subtract the weighted child uncertainty.
- `dt-split-worked` — local. The child contains six of eight reports.
- `dt-split-entropy-template` — 0.50. Half the cases have zero entropy and half have one bit.
- `dt-split-gain` — 0.19. Parent entropy one bit, weighted children .81.
- `dt-split-weight-slip` — left. Weight by conditional group frequencies 10/12 and 2/12.
- `dt-split-choose-feature` — invoice. Invoice fully separates the labels; new status leaves each child evenly split.
- `dt-grow-basics` — each. Optimize child splits separately on local samples.
- `dt-grow-worked` — validation. One validation mistake versus two for the deeper tree.
- `dt-grow-stop` — 3. Loop starts at zero and increments at depths 0,1,2.
- `dt-grow-local` — 1. Balanced right node has 1 bit; both children pure.
- `dt-grow-prune` — database. Pooled counts 6 Database,5 Cache.
- `dt-grow-validation` — 0.25. A misses one, B misses two among four.
- `dt-review-regression` — local. Mean minimizes squared error among targets at that leaf.
- `dt-review-equal-gain` — equal. Same parent and equal weighted child entropy imply equal gain.
- `dt-review-boundary` — 5. 4 passes the first ≤ test; 11 fails the second.
- `dt-review-remaining-entropy` — 0.75=12/16×1+4/16×0.
- `dt-explain-whole-tree` — Choose the split with largest parent entropy minus the child-size-weighted mean entropy. Route a new case by tests to a leaf and predict its most common training label. Prefer a smaller tree if its validation error is lower, as deeper splits may overfit.
- `dt-recall-follow-explain` — Starting at root, follow each binary feature test on that input. Output the most frequent training class among examples reaching its terminal leaf.
- `dt-recall-follow-leaf` — leaf. It supplies a prediction directly.
- `dt-recall-follow-output` — value. For squared error use each leaf’s mean response.
- `dt-recall-split-explain` — Information gain is the decrease in entropy from the parent to the children. Subtract the sum of the child entropies weighted by the fractions of parent examples routed to them.
- `dt-recall-split-scale` — gain. Subtract remaining weighted entropy from original.
- `dt-recall-split-formula` — w*l+(1-w)*r
- `dt-recall-grow-explain` — At a node select a binary split using the local training examples. Recurse on each child using just those examples routed there, subject to stopping rules.
- `dt-recall-grow-pruning` — replace. Pruning removes a formed subtree and substitutes a leaf.
- `dt-recall-grow-greedy` — local. Greedy choice optimizes immediate gain on the current subset.
