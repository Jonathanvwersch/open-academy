# bandits blind solutions

Seed 1. Recorded from learner-visible packets before opening the keys.

- `bandits-observed-reward` — a — A reward for the model it chose.
- `bandits-own-denominator` — a — Two requests used B, so there are two B rewards to average.
- `bandits-sample-template` — 0.25
- `bandits-sample-fixed` — 3
- `bandits-greedy-monitor` — a — It can revise B's estimate using B's new reward.
- `bandits-missing-feedback` — a — B has a sparse record, and the new requests provide no evidence about it.
- `bandits-bonus-input` — a — The less frequently chosen arm.
- `bandits-why-b-wins` — a — Its smaller choice count gives it a bonus large enough to overtake A.
- `bandits-score-template` — 1.79 = 3/8+2 sqrt(4/8).
- `bandits-score-fixed` — 0.99
- `bandits-epsilon-compare` — a — It loses its chance of being selected on that round.
- `bandits-cache-bonus` — 0.13
- `bandits-startup-basics` — a — Try each model once before comparing their scores.
- `bandits-unchanged-record` — a — The observed reward and the extra choice both belong to B.
- `bandits-startup-code` — counts[arm] == 0
- `bandits-count-failure` — Line 3, a. Increment the chosen arm's count by one for all rewards.
- `bandits-log-code` — sum(counts)+1
- `bandits-stale-data` — a — Give the latest checks more weight when estimating the model's reward.
- `bandits-router-code` — winner(means)
- `bandits-estimate-review` — a — The expected score per reply for each model.
- `bandits-bonus-later-review` — a — It grows as the upcoming round number rises.
- `bandits-weighted-greedy-review` — 0.3
- `bandits-bonus-gap-review` — 0.27
- `bandits-log-count-review` — Line 3, a. Divide by counts[arm] within the square root.
- `bandits-pick-tie-review` — score > best_score
- `bandits-explain` — Average rewards observed on that model's requests. A less-tested model can gain enough exploration bonus to have the highest index. Add this reward to its total and increment only its count.
- `bandits-sample-recall` — Each arm's reward distribution stays fixed. Observe only the reward sampled from the chosen arm.
- `bandits-true-value-recall` — a — Its expected reward when it is chosen.
- `bandits-sample-formula-recall` — s/n
- `bandits-score-recall` — Add c times sqrt(log(t)/n) to the empirical mean. Select a maximizing index.
- `bandits-bonus-recall` — a — How often each arm has been selected.
- `bandits-score-formula-recall` — q+c*sqrt(log(t)/n)
- `bandits-update-recall` — Add the observed reward to its own total and increment its count by one.
- `bandits-update-recall-contrast` — a — C's count increases and its reward total stays at zero.
- `bandits-startup-recall-contrast` — a — Its count is zero, so the usual score cannot be computed.
