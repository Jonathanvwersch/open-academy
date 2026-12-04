# Answer-field review for decision-trees

The field paths below are relative to each exercise ID in `content/exercises/decision-trees.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](decision-trees-blind.md).

- `dt-follow-basics` · `options[all,path,size], solution` — Following one branch per encountered test uniquely routes the input. Other branches' tests and leaf sample counts do not route it.
- `dt-follow-worked` · `options[first,equal,label], solution` — 3>1 moves to the second test, then 3≤3 sends the input left. Urgent is the eventual output, not the routing criterion.
- `dt-follow-python` · `accept, solution` — Code immediately returns the standard string. Exact accepted variants cover bare and both Python quote styles.
- `dt-follow-mean-template` · `params, answer_expr, tolerance, solution` — Training module counts 2 and 3 reach the query leaf for every template. Mean (a+b)/2 is exact across all nine pairs.
- `dt-follow-triage-label` · `options[network,quota,server], solution` — Right-leaf counts Network 0, Quota 2, Server 1. Network wins only globally.
- `dt-follow-mean` · `answer, tolerance, solution` — Five joins and 100 rows select durations 6 and 10. (10−8)²=4.
- `dt-split-basics` · `options[low,start,size], solution` — Initial entropy is constant among candidates, so only weighted residual entropy determines gain. Sizes alone omit label mix.
- `dt-split-worked` · `options[local,routine,urgent], solution` — Weight is local sample count 6/8. Coincidence with overall Routine count supplies no reason for weighting.
- `dt-split-entropy-template` · `params, answer_expr, tolerance, solution` — Binary uniform child entropy is 1, pure child entropy is 0. Weight 2b/(a+2b) with the requested two-place rounding covers a=2,4,6 and b=2,4.
- `dt-split-gain` · `answer, tolerance, solution` — Balanced parent starts at 1 and both child entropies are .81, hence gain .19 using supplied precision.
- `dt-split-weight-slip` · `options[right,left,equal], solution` — Remaining entropy weights the larger group fivefold: 10/12 vs 2/12. No parent term belongs in the remainder.
- `dt-split-choose-feature` · `options[invoice,account,tie], solution` — Invoice splits into pure 4+4 whereas both new/not-new groups contain two of each label. Gains 1 and 0.
- `dt-grow-basics` · `options[same,both,each], solution` — Training recurses separately. Pooling undoes the split and repeating its literal test yields no further partition.
- `dt-grow-worked` · `options[validation,train,rule], solution` — Smaller misses one Urgent, deeper misses two Routine on validation. Training accuracy favors the deeper tree, and validation is no tie.
- `dt-grow-stop` · `answer, tolerance, solution` — Strict depth<3 allows exactly the three increments beginning at 0,1,2.
- `dt-grow-local` · `answer, tolerance, solution` — At right node counts 2/2 start at one bit; pure children have zero. Root's six Error labels are excluded.
- `dt-grow-prune` · `options[cache,database,paths], solution` — Combining all former leaves gives 5 Cache, 6 Database; the largest individual leaf and old routes do not determine the new prediction.
- `dt-grow-validation` · `answer, tolerance, solution` — Held-out rows show one miss for A and two for B. Better tree's rate 1/4=.25.
- `dt-review-regression` · `options[local,whole,mode], solution` — A constant minimizing local squared error equals the local target mean; global mean mixes leaves and mode minimizes classification mistakes.
- `dt-review-equal-gain` · `options[first,second,equal], solution` — Both candidates subtract the same weighted after-entropy from the same parent. Sizes are already represented by weights.
- `dt-review-boundary` · `answer, tolerance, solution` — files=4 enters nested branch and records=11 skips return 2, producing 5.
- `dt-review-remaining-entropy` · `answer, tolerance, solution` — 12 balanced entries and four pure entries produce 12/16=.75 bit.
- `dt-explain-whole-tree` · `rubric[score,predict,size], exemplar` — Score, predict and size criteria all appear: reduce size-weighted entropy, trace root to majority leaf, avoid overfitting using validation.
- `dt-recall-follow-explain` · `rubric[route,leaf], exemplar` — The exemplar explicitly starts at root, follows tests, and identifies the most frequent training class among arrivals.
- `dt-recall-follow-leaf` · `options[split,leaf,branch], solution` — Leaf is terminal; a split and outgoing branch direct travel before a prediction.
- `dt-recall-follow-output` · `options[training,value,threshold], solution` — The question holds tests fixed; the output changes to a local mean. No test uses an unknown target, and the final split threshold need not match target units.
- `dt-recall-split-explain` · `rubric[difference,average], exemplar` — Both parent-minus-remainder and child sample shares in the remaining average appear in the exemplar.
- `dt-recall-split-scale` · `options[before,after,gain], solution` — Only gain is a difference. Before and after entropy each measure levels.
- `dt-recall-split-formula` · `variables, answer, solution` — Left and right fractions sum to one; substituting identical l=r correctly returns that common entropy.
- `dt-recall-grow-explain` · `rubric[split,repeat], exemplar` — The two criteria and exemplar cover the best binary split at the given node and recursion restricted to each arriving subset.
- `dt-recall-grow-pruning` · `options[replace,stop,follow], solution` — Collapsing an existing test subtree is pruning. The explicitly described simple depth stopping rule occurs during growth, and predicting preserves structure.
- `dt-recall-grow-greedy` · `options[whole,local,more], solution` — Immediate score on the local subset characterizes greediness; complete-tree lookahead and future split counts are different objectives.
