# Simulation for reinforcement learning

[Gymnasium Env API, reset and step](https://gymnasium.farama.org/api/env/) · [Tobin et al., §§2–3, domain randomization](https://arxiv.org/pdf/1703.06907)

| Passage and checked fields | Verification |
|---|---|
| sim-reset-step — tldr L18, explain L22, The four-tile level L23, figure/accessible description L30, When a move can fail L62, worked L77 | Reset supplies the initial observation; stepping produces successor observation, reward and end flags in the lesson API. Left/right/right/right gives −1−1−1+10=7. The blocked move still consumes a step. |
| sim-interaction-loop — tldr L113, explain L117, The loop L118, figure/accessible description L125, Two ways an episode can end L146, worked L158, Python L178 | Right-only policy reaches terminal in 3 steps for total 8; left-only reaches the five-step cap for −5. The executed example printed those outcomes and distinct termination status. A time limit is conceptually different from a terminal state. |
| sim-vector-envs — tldr L232, explain L236, How several copies collect moves faster L237, Many levels side by side L241, figure/accessible description L254, Finished copies restart on their own L289, worked L294 | Two parallel instances each supply one transition per vector call. Four calls yield eight transitions; only the instance that reached the terminal state restarts in the described schedule. Vector wrappers differ in their autoreset conventions. |
| sim-to-real — tldr L328, explain L332, The train/test environment gap L333, A jump with different success rates L337, figure/accessible description L342, Vary training and test separately L365, worked L370 | At jump success .5, expected return=.5×9−.5×10=−.5, below walking at 8. The mean of jump outcomes across three simulated settings is 4.25. Training on randomized dynamics can help transfer but cannot cover arbitrary unmodeled deployment changes. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L407 | sim-reset-step | The illustrated step interface separates termination from truncation. A partially observed environment can return an observation missing an internal variable. |
| Bullet 2, L408 | sim-interaction-loop | For a continuing task, a time-limit cutoff can still have nonzero continuation value. A task-defined finite horizon belongs in the state. |
| Bullet 3, L409 | sim-vector-envs | The reached final observation is used in the transition record; a reset observation is used for the next separate episode. |
| Bullet 4, L410 | sim-to-real | Averaging over randomized settings optimizes for that mix. Reporting by setting can expose weak performance masked by the mean. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/simulation-for-rl.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A simulator supplies next-state/reward samples under its modeled dynamics. Changing those dynamics changes the training distribution, so simulation performance needs separate real-world validation.

- Opening L11 (“A simulation environment runs the rules of a…”) → sim-reset-step, L60 (“In an MDP, use the current state and action to choose a next…”).
- Opening L13 (“An agent can practice in a local copy of a game…”) → sim-interaction-loop, L144 (“This is the interaction loop . Run it repeatedly to gather the…”).
- Recap L7, mdp. Specifying P(s′,r|s,a) fixes the next outcome law given s,a. Earlier history can matter in a partially observed representation. [Prerequisite lesson](../../../content/lessons/mdp.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| sim-reset-step | L19 → L66, L20 → L58, L21 → L76 | L30, Top: a level of four tiles numbered 1 to 4, with the character as a… (visible labels include 1, episode ends, reset() puts the…) |
| sim-interaction-loop | L114 → L122, L115 → L157, L116 → L205 | L125, Flowchart of the interaction loop. reset leads to the policy picking… (visible labels include reset(), episode ended?, no) |
| sim-vector-envs | L233 → L249, L234 → L243, L235 → L245 | L254, A grid with two rows, copy A always moving right and copy B always… (visible labels include start, tile 4, +10, 4 calls × 2 copies = 8…) |
| sim-to-real | L329 → L363, L330 → L367, L331 → L367 | L342, The four-tile level. Green arrows below the tiles walk from 1 to 2 to… (visible labels include 1, jump, then right: total…, otherwise the jump…) |
