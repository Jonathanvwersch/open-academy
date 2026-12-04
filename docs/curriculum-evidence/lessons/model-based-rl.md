# Model-based reinforcement learning

[Sutton and Barto, ch. 8, models, Dyna and changing environments](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| dyna-environment-model — tldr L18, explain L22, From an action to an outcome L23, figure/accessible description L30, One outcome or a whole list L41, Use the prediction to choose better L45, worked L53 | An environment model predicts successor state and reward conditioned on state/action. Equally likely successors of values 8,2 with γ=.5 and zero reward give targets 4,1 and expectation 2.5. |
| dyna-real-and-simulated — tldr L78, explain L82, Learn from real and predicted outcomes L83, One real action, more updates L89, figure/accessible description L96, How many planning updates? L110, worked L113, Python L130 | The real reward 8 moves warm/serve to 4 from zero with α=.5. A modelled cold/build step now targets 2 and updates its entry to 1. The example prints 4.0,1.0. |
| dyna-wrong-model — tldr L157, explain L161, Why a prediction can go stale L162, Compare a prediction with a real outcome L168, figure/accessible description L173, What a real trial changes L189, worked L192 | With target 8, two half steps from 3 yield 5.5,6.75. A stale model can supply many misleading planning targets even if real experience moves the estimate in the right direction. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
