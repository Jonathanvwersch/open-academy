# q-learning answer-field review

The [blind responses](q-learning-blind.md) were recorded before opening the authored bank. Each row covers the solution and any authored feedback, options, rubrics or exemplars. The numeric grid check used the learner grader, independent arithmetic and neighboring submissions of ±0.01. The code checks are recorded on their exercise rows.

- `dx-rl-3` — Blind answer 3.75 accepted.  Target 5.5, old value 2, midpoint 3.75.
- `ql-q-table-basics` — Confirmed b versus a, c, d by individual submission. Within Q-learning the continuation is greedy. An entry can be negative or greater than one and can differ from an immediate reward or a visit count.
- `qlp-wall-self-explain` — Confirmed a versus b, c, d by individual submission. The wall determines the successor, so it legitimately uses V*(1). Being a starting state or a worse action would not suffice.
- `qlp-greedy-pick` — Confirmed a versus b, c by individual submission. The middle row's argmax is Stay at 5. The 6 belongs to a different state and −2 is the worst middle-floor action.
- `qlp-bellman-template` — Blind answer 6.4 accepted. 108 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Grid calculation (10r+9max(q1,q2))/10. Comparing the wrong action, omitting γ and discounting the reward give the three incorrect rules.
- `qlp-two-moves` — Blind answer 3.5 accepted.  −1+.9×5 gives 3.5; omitting discount gives 4, omitting the step cost gives 4.5, discounting both gives 3.6.
- `qlp-reward-vs-value` — Confirmed a versus b, c by individual submission. In this deterministic game −1+.9×10=8. Treating this as the immediate or per-step average reward changes the quantity.
- `qlp-aisle-choice` — Confirmed a versus b, c by individual submission. Compare 14 and 15 directly. The passage-entry cost is already included.
- `ql-update-rule-basics` — Confirmed a versus b, c, d by individual submission. The continuation comes from the next state and its best available action. Summing observed episode rewards is the MC target.
- `qlp-second-target-self-explain` — Confirmed a versus b, c by individual submission. The max in the reached tile is 5. History of behavior and scaling by the learning rate do not determine this maximum.
- `qlp-update-template` — Blind answer 2.8 accepted. 143 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Grid calculation using integer hundredths: (100q+10η×(10r+9m−10q))/100 where 10η is an integer. Shared wrong feedback explains the recomputation wherever errors coincide.
- `qlp-final-move-update` — Blind answer 2.5 accepted.  Terminal reward 4 yields midpoint 2.5. Using γ on the immediate reward incorrectly gives 2.3.
- `qlp-wrong-state` — Confirmed a versus b, c by individual submission. The reached tile's max is 6. Its left value is only zero; adding the old entry to the target also changes the quantity.
- `qlp-rate-one` — Confirmed a versus b, c by individual submission. Old + target − old = target. Halfway requires η=.5; no movement generally requires η=0.
- `qlp-delivery-path` — Blind answer 0.85 accepted.  C first updates to 3. B's target is 1.7 and its update gives .85, before C changes a second time.
- `ql-explore-basics` — Confirmed a versus b, c, d by individual submission. Adding a constant preserves every Q ordering and does not explore. b.feedback calls epsilon “small”, although epsilon=.9 or 1 is allowed.
- `qlp-greedy-chance-self-explain` — Confirmed a versus b, c by individual submission. The exploration branch contributes .05 on top of .9 greedy mass, regardless of the magnitudes of the non-tied Q values.
- `qlp-greedy-stuck` — Confirmed a versus b, c by individual submission. With A always paying 1, its value stays positive. Unvisited B remains at zero.
- `qlp-greedy-chance-template` — Blind answer 0.87 accepted. 8 legal parameter combinations independently evaluated. 0 correct/adjacent-cent failures and 0 wrong-feedback failures. Independent two-branch formula 1−ε+ε/k, rounded at the end. The two common mistakes omit one branch each.
- `qlp-explore-target` — Blind answer 6.15 accepted.  Q-learning uses max 7, resulting in 6.15. SARSA would bootstrap from 3 giving 4.35; copying target gives 8.3.
- `qlp-off-policy-meaning` — Confirmed a versus b, c by individual submission. The behavior policy chooses visited entries; using a greedy target permits learning while behavior explores.
- `qlp-vacuum-deploy` — Confirmed a versus b, c by individual submission. With accurate optimal values, taking a maximizer yields optimal expected return. Q-values are not probabilities and can be negative.
- `ql-full-run-basics` — Confirmed a versus b, c, d by individual submission. Only the visited table entry receives an update, including when the TD error is zero. The next row is read as input.
- `qlp-old-guess-self-explain` — Confirmed a versus b, c by individual submission. Target 5.75 uses a successor estimate below 10. Halfway from 1.5 gives 3.625, regardless of behavior-policy exploration.
- `qlp-move-order` — Confirmed a versus b, c by individual submission. Observe r and s' first, then update the entry indexed by the original s. Overwriting that variable before updating breaks the lookup.
- `qlp-code-read-update` — Blind answer 4.2 accepted.  Executed Python: max of 4 and 6 gives target 6.4 and printed update 4.2.
- `qlp-code-terminal` — Blind code accepted. Equivalent 0e0 rejected. All three accepted literals evaluate to numerical zero, as does rejected valid Python 0e0. The prompt permits other zero literals; specify the form or expand acceptance.
- `qlp-grid-table-size` — Blind answer 9 accepted.  Three nonterminal tiles each allow three actions. Tile 4 contributes zero entries.
- `qlp-arm-states` — Confirmed a versus b, c by individual submission. a.feedback overstates that “almost no entry gets updated” absent visit frequencies; say many may receive few updates. b.feedback should specify the next state need not be predicted in advance: Q-learning observes where each move led.
- `ql-explain-learning` — Rubric r2 (required), update (required), r3 (required), terminal (optional). The update and exploration steps explicitly support the nonterminal target, interpolating the visited entry, exploration of otherwise untried actions, and optional terminal handling.
- `ql-recall-q-table-say` — Rubric table (required), greedy (required), reward (optional). Current-state argmax chooses greedily under the tabulated estimates. In a stochastic environment the optional reward-plus-continuation claim should be an expectation across outcomes.
- `ql-recall-q-table-contrast` — Confirmed a versus b, c, d by individual submission. A forced first right excludes taking the best first move left but allows choosing left later. No averaging across first actions is needed.
- `ql-recall-q-table-formula` — Grader replay “max_{a'} Q^*(s',a')” accepted, “V*(s')” accepted, “Q*(s',a')” rejected. Taking V* at the reached state is equivalent to maximizing its Q* values. An individual next action without maximization cannot fill the blank.
- `ql-recall-update-rule-say` — Rubric target (required), update (required), terminal (optional). The update step supplies the target, move toward target, and special terminal case. Its exemplar contains both required claims.
- `ql-recall-update-rule-contrast` — Confirmed a versus b, c, d by individual submission. Gap = target − Q and can be negative. Reward, target and learning rate are different quantities.
- `ql-recall-update-rule-formula` — Independent expression q+eta*(r+gamma*m-q) accepted. Wrong rule q+eta*(r+m-q) rejected. At eta=1 the answer equals target. With eta=.5, gamma=.9,q=2,r=1,m=5 the result is 3.75.
- `ql-recall-explore-say` — Rubric epsilon (required), off-policy (required), stuck (optional). Required epsilon criterion calls it a small probability. Epsilon=.9 remains valid; the exemplar correctly states its full-range probability meaning and independent greedy target.
- `ql-recall-explore-contrast` — Confirmed a versus b, c, d by individual submission. Off-policy max chooses left irrespective of the exploratory action, without averaging or using the preceding tile.
- `ql-recall-explore-formula` — Independent expression 1-eps+eps/k accepted. Wrong rule 1-eps rejected. At eps=0 probability is 1; at eps=1 it is 1/k and at k=1 it stays 1 for every epsilon.
- `ql-recall-full-run-say` — Rubric loop (required), table (required). The tabular-learning step shows the exact transition/update loop and explains why independent entries scale poorly. The exemplar supplies both criteria.
- `ql-recall-full-run-contrast` — Confirmed a versus b, c, d by individual submission. Different screens have separate entries. Timing of termination and global reward knowledge do not cause the sample requirement.
- `ql-recall-full-run-contrast2` — Confirmed a versus b, c, d by individual submission. The Robbins–Monro sums apply per pair with infinite visits. Always acting greedily, visiting once or using a fixed positive step size can each violate a sufficient convergence condition.
- `qlp-epsilon-branch-choice` — Blind right accepted. Opposite action rejected. Executed the displayed script with the specified random draws: .65≥.1 selects argmax 4 and prints right. “left” fails grading.
- `qlp-exploring-target-fix` — Confirmed b versus a, c by individual submission. The target must include both reached-state actions irrespective of the old action. When previous and planned actions both equal wait, c can miss a higher-valued advance.

## Independent repair recheck

The terminal prompt requests an integer literal, for which 0 is the conventional answer. The production grader accepts 0 and the previously rejected equivalent 0e0, and rejects 1. The revised exploration criterion and b.feedback both remain accurate at ε=0, .9 and 1. Replayed each state-table option. The new a.feedback conditions slow coverage on limited experience; b.feedback distinguishes observing a next state from needing its transition model in advance.

The revised optional reward criterion averages over outcomes. For a forced action with equal chances of reward 0 or 4 followed by termination, its optimal value is 2, which neither individual realized reward equals. The revised criterion gives 2, consistent with expected discounted return.
