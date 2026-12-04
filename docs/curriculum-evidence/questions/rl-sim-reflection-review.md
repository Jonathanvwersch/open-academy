# Answer-field review for rl-sim-reflection

The field paths below are relative to each exercise ID in `content/exercises/rl-sim-reflection.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](rl-sim-reflection-blind.md).

- `rlsim-discounted-return` · `answer, tolerance, common_wrong, solution` — The first reward has exponent zero, the third exponent two: 0+1+2=3. Omitting the discount gives 10 and discounting both later rewards once gives 5.
- `rlsim-baseline-advantage` · `answer, tolerance, common_wrong, solution` — The sample estimator is return minus baseline, yielding −.4. The +.4 response reverses the direction and .3 omits the baseline. Its negative contribution opposes the action log-probability gradient.
- `rlsim-negative-clip` · `answer, tolerance, common_wrong, solution` — For a negative advantage the lower clipped ratio .8 multiplies −2 to −1.6. Taking the minimum with −1 yields −1.6, while −2.4 uses the wrong boundary.
- `rlsim-ratio-overshoot` · `options[a,b,c], solution` — A raw policy probability ratio can reach 1.25 as the clipped objective restricts sample incentives, with finite steps and shared parameters. The collection policy remains fixed over batch reuse.
- `rlsim-evaluation-claim` · `options[a,b,c], solution` — Held-out seeds can realize identical start cells and trajectories. Clarified b.feedback and solution to avoid implying guaranteed disjoint episodes. The observed improvement applies to evaluated episodes under the original dynamics.

Independent recheck of rlsim-evaluation-claim. Drawing fresh seeds from the same gridworld changes PRNG inputs, while starts still come from the same set of 24 cells. With more than 24 seeds repeated start cells are inevitable; new seeds alone cannot establish generalization to excluded starting cells or changed dynamics.
