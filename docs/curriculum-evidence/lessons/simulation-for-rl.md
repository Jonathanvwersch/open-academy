# Simulation for reinforcement learning

[Gymnasium Env API, reset and step](https://gymnasium.farama.org/api/env/) · [Tobin et al., §§2–3, domain randomization](https://arxiv.org/pdf/1703.06907)

| Passage and checked fields | Verification |
|---|---|
| sim-reset-step — tldr L18, explain L22, The four-tile level L23, figure/accessible description L30, When a move can fail L62, worked L77 | Reset supplies the initial observation; stepping produces successor observation, reward and end flags in the lesson API. Left/right/right/right gives −1−1−1+10=7. The blocked move still consumes a step. |
| sim-interaction-loop — tldr L113, explain L117, The loop L118, figure/accessible description L125, Two ways an episode can end L146, worked L158, Python L178 | Right-only policy reaches terminal in 3 steps for total 8; left-only reaches the five-step cap for −5. The executed example printed those outcomes and distinct termination status. A time limit is conceptually different from a terminal state. |
| sim-vector-envs — tldr L232, explain L236, How several copies collect moves faster L237, Many levels side by side L241, figure/accessible description L254, Finished copies restart on their own L289, worked L294 | Two parallel instances each supply one transition per vector call. Four calls yield eight transitions; only the instance that reached the terminal state restarts in the described schedule. Vector wrappers differ in their autoreset conventions. |
| sim-to-real — tldr L328, explain L332, The train/test environment gap L333, A jump with different success rates L337, figure/accessible description L342, Vary training and test separately L365, worked L370 | At jump success .5, expected return=.5×9−.5×10=−.5, below walking at 8. The mean of jump outcomes across three simulated settings is 4.25. Training on randomized dynamics can help transfer but cannot cover arbitrary unmodeled deployment changes. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
