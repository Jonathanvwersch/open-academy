# Actor–critic

[Sutton and Barto, ch. 13](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) §13.5, one-step actor–critic for episodic discounted tasks.

| Passage and checked fields | Verification |
|---|---|
| ac-one-step — tldr L20, explain L23, Make a prediction for each state L24, Compare with the starting prediction L34, figure/accessible description L43, What the TD error tells us L59, worked L62 | Bootstrapped target 2+.5×8=6 minus old state value 4 gives δ=2. Without successor value at termination, δ=2−4=−2. An imperfect critic can bias an advantage estimate. |
| ac-policy-update — tldr L85, explain L88, Turn the TD error into a policy update L89, The TD error and slope set the direction L101, figure/accessible description L112, worked L127 | At the second time step the discount accumulator is .5. Actor increment .5×.5×2×.5=.25 gives θ=1.25, using the old TD error and log-policy derivative. |
| ac-value-update — tldr L148, explain L152, Move the value prediction toward the target L153, Share the TD error between the two updates L163, figure/accessible description L168, worked L182, Python L194 | Critic step .25×2=.5 increases value 4→4.5. Discount accumulator becomes .25. Code confirmed (4.5,1.25,.25); the actor and critic have separate rates and share the same pre-update error. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
