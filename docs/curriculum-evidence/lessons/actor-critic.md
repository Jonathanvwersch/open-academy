# Actor–critic

[Sutton and Barto, ch. 13](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) §13.5, one-step actor–critic for episodic discounted tasks.

| Passage and checked fields | Verification |
|---|---|
| ac-one-step — tldr L20, explain L23, Make a prediction for each state L24, Compare with the starting prediction L34, figure/accessible description L43, What the TD error tells us L59, worked L62 | Bootstrapped target 2+.5×8=6 minus old state value 4 gives δ=2. Without successor value at termination, δ=2−4=−2. An imperfect critic can bias an advantage estimate. |
| ac-policy-update — tldr L85, explain L88, Turn the TD error into a policy update L89, The TD error and slope set the direction L101, figure/accessible description L112, worked L127 | At the second time step the discount accumulator is .5. Actor increment .5×.5×2×.5=.25 gives θ=1.25, using the old TD error and log-policy derivative. |
| ac-value-update — tldr L148, explain L152, Move the value prediction toward the target L153, Share the TD error between the two updates L163, figure/accessible description L168, worked L182, Python L194 | Critic step .25×2=.5 increases value 4→4.5. Discount accumulator becomes .25. Code confirmed (4.5,1.25,.25); the actor and critic have separate rates and share the same pre-update error. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L218 | ac-one-step | An actor samples an action from its row; a state-value critic estimates expected return before the action. |
| Bullet 2, L219 | ac-one-step | At a terminal transition the error becomes reward minus current value. |
| Bullet 3, L220 | ac-policy-update | The episode factor I scales the whole update; positive δ raises a selected action’s log probability locally. |
| Bullet 4, L221 | ac-value-update | With β=.5 the update places the old tabular value halfway toward the one-step target. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/actor-critic.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A TD error r+γV(s′)−V(s) is positive when the observed bootstrapped target exceeds the critic's baseline.

- Opening L13 (“An actor–critic method learns a policy, called…”) → ac-one-step, L26 (“In one-step actor–critic, a transition records one choice:…”).
- Opening L15 (“REINFORCE waits for the rewards through the end…”) → ac-one-step, L26 (“In one-step actor–critic, a transition records one choice:…”).
- Recap L7, policy-gradients. A sampled score-function term is (G−b)∇log π(a|s). Positive advantage favors that action locally. An action-independent baseline has zero expected score contribution conditional on state. [Prerequisite lesson](../../../content/lessons/policy-gradients.yaml).
- Recap L9, monte-carlo-td. MC uses the sampled remaining return. One-step TD replaces that tail with the next-state estimate, dropping the bootstrap after genuine termination. [Prerequisite lesson](../../../content/lessons/monte-carlo-td.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ac-one-step | L21 → L26, L22 → L32 | L43, The critic predicts a return of 4 while the assistant is awaiting a… (visible labels include Awaiting test, Value 8, Subtract the starting…) |
| ac-policy-update | L86 → L91, L87 → L91 | L112, With a positive log-probability slope, a negative TD error moves… (visible labels include Old parameter, Zero TD error, When the log-probability…) |
| ac-value-update | L149 → L155, L150 → L199, L151 → L165 | L168, Both updates use the TD error of 2. The critic scales it by its rate.… (visible labels include TD error from old…, its learning rate, weight and slope) |
