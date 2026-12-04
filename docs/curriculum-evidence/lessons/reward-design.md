# Reward design

[Sutton and Barto, ch. 3, goals, rewards and returns](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf). The finite-path shaping calculation is independently derived below.

| Passage and checked fields | Verification |
|---|---|
| rd-sparse — tldr L18, explain L22, A four-tile game level L23, figure/accessible description L32, Rewards that come rarely L50, worked L64 | Sparse terminal reward 10 at index 2 or 4 yields 8.1 vs 6.561 at γ=.9. With γ=1 both pay 10 if completed. Additional step costs change the comparison. |
| rd-shaping — tldr L88, explain L92, Rewards along the way L93, A score for each tile L97, figure/accessible description L108, Why the best path stays the same L130, worked L151 | At γ=1 the added potential difference telescopes to endpoint minus start. Finishing at tile 4 from 1 adds 3 to either path, giving 11 and 9. For general discounted shaping the next potential must receive γ; differing terminal potentials could change rankings. |
| rd-hacking — tldr L188, explain L192, A bonus with a loophole L193, figure/accessible description L208, Why looping can score more than finishing L229, Asking how a reward could be gamed L235, worked L244 | Right bonus +3 and ordinary step cost −1 make the forward/back two-step loop yield +1. Direct completion pays 17; n loops then completion pays 17+n, an unbounded incentive with no cap at γ=1. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L283 | rd-sparse | A zero reward on every pre-goal step fails to distinguish which attempted action caused later success until a rewarding trajectory is observed. |
| Bullet 2, L284 | rd-shaping | Summing discounted potential differences telescopes to a fixed start offset plus the discounted terminal potential. Zero terminal potential or a vanishing infinite-tail term preserves ranking. |
| Bullet 3, L285 | rd-hacking | For a positive-reward loop with γ=1 and no time limit, adding another traversal strictly raises the return of an eventual finish. |
| Bullet 4, L286 | rd-hacking | Compare policies under the proxy and intended outcome: success tokens or repeated bonuses can improve the proxy while leaving the intended task unfinished. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/reward-design.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A proxy may reward an action that damages the intended outcome, because maximizing the proxy orders actions according to its own numerical scores.

- Opening L11 (“Reward design is choosing what pays in a task.…”) → rd-hacking, L195 (“Reward hacking happens when an agent earns reward through a…”).
- Opening L13 (“A progress bonus called potential-based shaping…”) → rd-hacking, L243 (“Potential-based shaping avoids this new loophole: at \gamma=1…”).
- Recap L7, mdp. Specifying P(s′,r|s,a) fixes the next outcome law given s,a. Earlier history can matter in a partially observed representation. [Prerequisite lesson](../../../content/lessons/mdp.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rd-sparse | L19 → L65, L20 → L65, L21 → L63 | L32, A four-tile level numbered 1 to 4 from left to right, with walls at… (visible labels include start, tile 2, every other move: reward…) |
| rd-shaping | L89 → L95, L90 → L101, L91 → L150 | L108, The four-tile level with potential psi equal to the tile number, 1,… (visible labels include tile 1, Ψ = 2, move left: Ψ goes 3 → 2,…) |
| rd-hacking | L189 → L195, L190 → L231, L191 → L243 | L208, The four-tile level. Reaching tile 4 earns a base reward of +10 and… (visible labels include tile 1, +10 base, +3 bonus, each round trip: +2 − 1…) |
