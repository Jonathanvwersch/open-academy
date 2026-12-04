# Reward design

[Sutton and Barto, ch. 3, goals, rewards and returns](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf). The finite-path shaping calculation is independently derived below.

| Passage and checked fields | Verification |
|---|---|
| rd-sparse — tldr L18, explain L22, A four-tile game level L23, figure/accessible description L32, Rewards that come rarely L50, worked L64 | Sparse terminal reward 10 at index 2 or 4 yields 8.1 vs 6.561 at γ=.9. With γ=1 both pay 10 if completed. Additional step costs change the comparison. |
| rd-shaping — tldr L88, explain L92, Rewards along the way L93, A score for each tile L97, figure/accessible description L108, Why the best path stays the same L130, worked L151 | At γ=1 the added potential difference telescopes to endpoint minus start. Finishing at tile 4 from 1 adds 3 to either path, giving 11 and 9. For general discounted shaping the next potential must receive γ; differing terminal potentials could change rankings. |
| rd-hacking — tldr L188, explain L192, A bonus with a loophole L193, figure/accessible description L208, Why looping can score more than finishing L229, Asking how a reward could be gamed L235, worked L244 | Right bonus +3 and ordinary step cost −1 make the forward/back two-step loop yield +1. Direct completion pays 17; n loops then completion pays 17+n, an unbounded incentive with no cap at γ=1. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
