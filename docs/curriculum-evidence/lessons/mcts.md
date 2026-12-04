# Monte Carlo tree search

[Silver et al., AlphaZero, Methods, Search algorithm](https://arxiv.org/pdf/1712.01815) and [Sutton and Barto, ch. 8, planning and search](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| mcts-grow-tree — tldr L20, explain L24, Follow a path from the root L25, The river game L29, Try a path and extend the tree L39, figure/accessible description L48, worked L63, Python L72 | Selection follows tried or available edges; expanding a nonterminal leaf adds legal moves and the evaluator estimates its value. The code produced empty terminal children and Wait/Raise for Bridge. |
| mcts-score-edges — tldr L95, explain L99, Keep a record for each move L100, Add a bonus to the mean L119, worked L132, Python L158 | For counts 3/1, priors .5/.5, means .5/.375 and c=1, scores .5+.25=.75 and .375+.5=.875 choose Tunnel, confirmed by code. At a fresh root counts zero require a tie convention. |
| mcts-back-up — tldr L190, explain L194, Evaluate the position we reach L195, Update the edges we followed L199, figure/accessible description L210, worked L232, Python L249 | On this alternating two-player zero-sum game, a leaf evaluation +.5 for Ada is −.5 for Ben. Backup gives Block (1,−.5,−.5), Tunnel (2,.875,.4375), reproduced by the snippet. |
| mcts-play-move — tldr L270, explain L274, Choose by root visit counts L275, Control how concentrated the chances are L283, worked L292, Python L311 | Counts 3,2 give Bridge probability .6 at τ=1 and 9/13=.6923 at τ=.5; the code printed both. Greedy most visits chooses Bridge, although the bounded search missed a winning opposing reply. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L330 | mcts-grow-tree | Iterations return to the root and expand a new edge only if the reached position admits one. Terminal positions need no expansion. |
| Bullet 2, L331 | mcts-score-edges | PUCT adds a prior- and visit-dependent bonus to the current value, so its preferred search edge can differ from the largest Q alone. |
| Bullet 3, L332 | mcts-back-up | Backups count a visit and add a signed value. Opposing player viewpoints require changing sign in the two-player zero-sum setting. |
| Bullet 4, L333 | mcts-play-move | Root visit counts generate the policy target and can be sampled during training. Match-time action choice was by visit count in the stated AlphaZero protocol. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/mcts.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Updating visits and rollout returns changes a subtree's estimated value. An exploration bonus favors less visited branches, so the search need not always choose the current best mean.

- Opening L13 (“Monte Carlo tree search (MCTS) plans a move by…”) → mcts-score-edges, L109 (“- The prior probability P(s,a) is the probability the network…”).
- Opening L15 (“AlphaZero learns by playing against itself. At…”) → mcts-grow-tree, L43 (“At the leaf, expansion adds legal edges if play can continue.…”).
- Recap L7, model-based-rl. A model can supply a successor state and reward for planning without making that real move. Errors in the model can therefore alter simulated returns. [Prerequisite lesson](../../../content/lessons/model-based-rl.yaml).
- Recap L9, bandits. With equal reward estimates, a bonus proportional to √(log t/n) favors the arm with smaller positive visit count. [Prerequisite lesson](../../../content/lessons/bandits.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mcts-grow-tree | L21 → L27, L22 → L41, L23 → L67 | L48, From Ada at Start, the orange Bridge edge reaches Ben at Bridge, and… (visible labels include Ada at Start, Ben at Tunnel, Ben wins) |
| mcts-score-edges | L96 → L148, L97 → L129, L98 → L131 | No embedded SVG |
| mcts-back-up | L191 → L197, L192 → L197, L193 → L247 | L210, From Ada at Start, Bridge goes to Ben at Bridge and Tunnel to Ben at… (visible labels include Ada at Start, Pass, Ben wins) |
| mcts-play-move | L271 → L277, L272 → L279, L273 → L279 | No embedded SVG |
