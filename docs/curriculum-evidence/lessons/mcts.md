# Monte Carlo tree search

[Silver et al., AlphaZero, Methods, Search algorithm](https://arxiv.org/pdf/1712.01815) and [Sutton and Barto, ch. 8, planning and search](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| mcts-grow-tree — tldr L20, explain L24, Follow a path from the root L25, The river game L29, Try a path and extend the tree L39, figure/accessible description L48, worked L63, Python L72 | Selection follows tried or available edges; expanding a nonterminal leaf adds legal moves and the evaluator estimates its value. The code produced empty terminal children and Wait/Raise for Bridge. |
| mcts-score-edges — tldr L95, explain L99, Keep a record for each move L100, Add a bonus to the mean L119, worked L132, Python L158 | For counts 3/1, priors .5/.5, means .5/.375 and c=1, scores .5+.25=.75 and .375+.5=.875 choose Tunnel, confirmed by code. At a fresh root counts zero require a tie convention. |
| mcts-back-up — tldr L190, explain L194, Evaluate the position we reach L195, Update the edges we followed L199, figure/accessible description L210, worked L232, Python L249 | On this alternating two-player zero-sum game, a leaf evaluation +.5 for Ada is −.5 for Ben. Backup gives Block (1,−.5,−.5), Tunnel (2,.875,.4375), reproduced by the snippet. |
| mcts-play-move — tldr L270, explain L274, Choose by root visit counts L275, Control how concentrated the chances are L283, worked L292, Python L311 | Counts 3,2 give Bridge probability .6 at τ=1 and 9/13=.6923 at τ=.5; the code printed both. Greedy most visits chooses Bridge, although the bounded search missed a winning opposing reply. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
