# Q-learning

[Sutton and Barto, ch. 6, off-policy TD control: Q-learning](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| ql-q-table — tldr L19, explain L23, A game agent on a four-tile level L24, One number for each state and action L30, figure/accessible description L37, Choosing from the table L61, Where the values come from L65, worked L72 | For γ=.9, right-action optimal values moving backward from exit are 10,8,6.2. Left at the starting wall yields 4.58; terminal future value is zero. |
| ql-update-rule — tldr L105, explain L110, Learning from one move L111, Set a target for the move you just made L115, Change the estimate by a fraction of the error L123, figure/accessible description L136, The reward spreads back along the game level L161, worked L166 | With zero initial values and α=.5, the first three visited entries become −.5,−.5,5. On a subsequent visit the updated successor maximum yields target 3.5. |
| ql-explore — tldr L200, explain L204, A bad estimate can stop an agent trying a good move L205, figure/accessible description L213, Sometimes choose a move at random L241, Learning the best values while exploring L249, worked L254 | Uniform exploration among both actions, even the greedy action, gives .95/.05 at ε=.1 for a unique best action. The target uses the highest estimated successor value regardless of sampled behavior. |
| ql-full-run — tldr L285, explain L289, The whole algorithm L290, When will the guesses approach the right values? L302, A table gets unwieldy with too many states L313, worked L318, Python L329 | Ran the full example; it prints left/right values 4.58/6.2, 4.58/8, 6.2/10. Exact optimality in this deterministic toy is distinct from general approximation guarantees. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L369 | ql-q-table | The order of actions in a row determines which action index receives its value; greedy selects a maximum of the current estimates. |
| Bullet 2, L370 | ql-update-rule | With target y the update is a step η toward y. At a terminal transition y=r regardless of next-state table entries. |
| Bullet 3, L371 | ql-explore | Uniform random exploration gives at least ε/k probability to each allowed action at a visited state. The target still uses a maximum. |
| Bullet 4, L372 | ql-full-run | For each repeatedly visited pair the schedule 1/n has divergent sum and convergent squared sum. A finite trajectory cannot certify infinite visitation. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/q-learning.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For a nonterminal transition the target is r+γ max_a Q(s′,a); for a terminal transition it is r. A step of size α moves the sampled entry α times its target error.

- Opening L11 (“Q-learning uses each move's outcome to revise…”) → ql-update-rule, L117 (“A temporal difference compares the old estimate with a target…”).
- Opening L13 (“A game agent doesn't need to know the odds or…”) → ql-explore, L247 (“A positive \varepsilon gives every available action a chance…”).
- Recap L7, value-functions. With a greedy optimal continuation, the target uses the maximum action value at the successor, inside the environment expectation. Nonterminal action choice precedes later outcomes. [Prerequisite lesson](../../../content/lessons/value-functions.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ql-q-table | L20 → L26, L21 → L26, L22 → L26 | L37, A game level of four tiles in a row. Tiles 1, 2 and 3 each show two… (visible labels include Best values Q (s, a):…, ← 4.58, orange: the bigger value…) |
| ql-update-rule | L106 → L113, L107 → L117, L108 → L129, L109 → L163 | L136, A number line from 0 to 10. The old value Q(3, right) is 0, shown as… (visible labels include 0, 10, the update closes half…) |
| ql-explore | L201 → L243, L202 → L243, L203 → L251 | L213, The game level with a side exit to the left of tile 1. From tile 1,… (visible labels include side exit, +10, goal unvisited) |
| ql-full-run | L286 → L300, L287 → L311, L288 → L304 | No embedded SVG |
