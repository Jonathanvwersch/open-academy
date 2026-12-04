# Markov decision processes

[Sutton and Barto, ch. 3, agent–environment interface, return and Markov property](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| mdp-task — tldr L20, explain L24, A four-tile game level L25, figure/accessible description L32, What one step records L50, What do we need to predict the next move's outcome? L58, worked L63 | Current tile and action suffice in the stated deterministic corridor. Right from 3 terminates at 4 with reward 10; left from 1 stays at 1 with −1. A richer environment may require more state to make this Markov. |
| mdp-transitions — tldr L87, explain L91, One choice can have two outcomes L92, figure/accessible description L99, A probability for every destination L115, The average reward of one action L125, worked L128 | The icy right action from 3 terminates with probability .8 or stays with .2. Rewards are linked to the outcomes, giving .8×10+.2×(−1)=7.8. Their probabilities sum to one. |
| mdp-discount — tldr L161, explain L165, Rewards arrive at different times L166, figure/accessible description L173, Choose how delay affects a reward L187, The complete task description L199, worked L209 | Return weights the immediate reward by one. For −1,−1,10 and γ=.9 the contributions are −1,−.9,+8.1 and total 6.2. The episodic terminal state has no subsequent return. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
