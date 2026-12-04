# Q-learning

[Sutton and Barto, ch. 6, off-policy TD control: Q-learning](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| ql-q-table — tldr L19, explain L23, A game agent on a four-tile level L24, One number for each state and action L30, figure/accessible description L37, Choosing from the table L61, Where the values come from L65, worked L72 | For γ=.9, right-action optimal values moving backward from exit are 10,8,6.2. Left at the starting wall yields 4.58; terminal future value is zero. |
| ql-update-rule — tldr L105, explain L110, Learning from one move L111, Set a target for the move you just made L115, Change the estimate by a fraction of the error L123, figure/accessible description L136, The reward spreads back along the game level L161, worked L166 | With zero initial values and α=.5, the first three visited entries become −.5,−.5,5. On a subsequent visit the updated successor maximum yields target 3.5. |
| ql-explore — tldr L200, explain L204, A bad estimate can stop an agent trying a good move L205, figure/accessible description L213, Sometimes choose a move at random L241, Learning the best values while exploring L249, worked L254 | Uniform exploration among both actions, even the greedy action, gives .95/.05 at ε=.1 for a unique best action. The target uses the highest estimated successor value regardless of sampled behavior. |
| ql-full-run — tldr L285, explain L289, The whole algorithm L290, When will the guesses approach the right values? L302, A table gets unwieldy with too many states L313, worked L318, Python L329 | Ran the full example; it prints left/right values 4.58/6.2, 4.58/8, 6.2/10. Exact optimality in this deterministic toy is distinct from general approximation guarantees. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
