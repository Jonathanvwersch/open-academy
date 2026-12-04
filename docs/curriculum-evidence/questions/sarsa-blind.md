# sarsa blind solutions

Seed 1. Recorded from learner-visible packets before opening the keys.

- `sarsa-target-basics` — c — The value of the action chosen in the new state.
- `sarsa-target-self-explain` — a — Lite was chosen for the next move.
- `sarsa-target-terminal` — 5
- `sarsa-target-template` — 1.5
- `sarsa-target-wrong-entry` — b — Change the value for skipping the old record.
- `sarsa-target-finishing` — 1.5
- `sarsa-policy-basics` — c — SARSA, since it uses the next choice from that rule.
- `sarsa-policy-self-explain` — b — It uses the largest value in the review state.
- `sarsa-policy-agreement` — b — SARSA chooses an action with the largest next-state value.
- `sarsa-policy-gap-template` — 5
- `sarsa-policy-ranking` — c — Finish with exploration; send with greedy review.
- `sarsa-policy-transfer` — 6.2 from 2+.5(.6×12+.2×6+.2×0).
- `sarsa-loop-basics` — a — After observing the new state and before the update.
- `sarsa-loop-self-explain` — b — The routing agent uses the choice it saved for the target.
- `sarsa-loop-carry` — b — Take Escalate in Review on the next pass.
- `sarsa-loop-terminal-code` — 3
- `sarsa-loop-template` — 5
- `sarsa-loop-transfer` — Fast
- `sarsa-review-greedy` — a — They match even if the agents break the tie differently.
- `sarsa-review-zero-discount` — c — Both targets equal the reward they just observed.
- `sarsa-review-update` — −0.5
- `sarsa-review-compared-target` — 1.5
- `sarsa-review-terminal-loop` — a — Update the visited entry with the reward as target, then exit.
- `sarsa-review-table-key` — 5
- `sarsa-recall-target-say` — Observe the reward and reached state, sample the next action from the behavior policy and add its discounted table value to the reward.
- `sarsa-recall-target-contrast` — b — The reward received for that prediction.
- `sarsa-recall-target-formula` — q+e*(r+g*v-q)
- `sarsa-recall-policy-say` — On-policy control learns and improves the policy generating the actions. SARSA bootstraps from the action selected by that same policy.
- `sarsa-recall-policy-contrast` — c — Pick a highest-value action at later steps.
- `sarsa-recall-policy-roles` — b — The behavior policy.
- `sarsa-recall-loop-say` — After observing the successor and before updating Q, choose the next action. Carry and execute exactly that choice next time.
- `sarsa-recall-loop-contrast` — a — Update the visited entry, then stop the episode.
- `sarsa-recall-loop-redraw` — c — The update can change which action has the highest value.
- `sarsa-final-explain` — SARSA samples the next action epsilon-greedily and uses its Q; Q-learning maximizes Q over next actions. SARSA carries and executes the sampled action.
