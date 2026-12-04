# Markov decision processes

[Sutton and Barto, ch. 3, agent–environment interface, return and Markov property](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| mdp-task — tldr L20, explain L24, A four-tile game level L25, figure/accessible description L32, What one step records L50, What do we need to predict the next move's outcome? L58, worked L63 | Current tile and action suffice in the stated deterministic corridor. Right from 3 terminates at 4 with reward 10; left from 1 stays at 1 with −1. A richer environment may require more state to make this Markov. |
| mdp-transitions — tldr L87, explain L91, One choice can have two outcomes L92, figure/accessible description L99, A probability for every destination L115, The average reward of one action L125, worked L128 | The icy right action from 3 terminates with probability .8 or stays with .2. Rewards are linked to the outcomes, giving .8×10+.2×(−1)=7.8. Their probabilities sum to one. |
| mdp-discount — tldr L161, explain L165, Rewards arrive at different times L166, figure/accessible description L173, Choose how delay affects a reward L187, The complete task description L199, worked L209 | Return weights the immediate reward by one. For −1,−1,10 and γ=.9 the contributions are −1,−.9,+8.1 and total 6.2. The episodic terminal state has no subsequent return. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L232 | mdp-task | The joint transition/reward kernel and choice of available action determine outcomes; γ determines how rewards are valued. |
| Bullet 2, L233 | mdp-task | Conditional independence of the next outcome from earlier history is a property of the chosen state representation. |
| Bullet 3, L234 | mdp-transitions | Marginalizing the joint kernel over rewards gives destination probabilities totaling one. A deterministic reward at each destination concentrates its entire mass there. |
| Bullet 4, L235 | mdp-transitions | The linear expectation is ΣrP(r), so unlikely outcomes contribute proportionally less. |
| Bullet 5, L236 | mdp-discount | Recursing Gₜ=rₜ₊₁+γGₜ₊₁ gives coefficient γᵏ after k additional delays. Conditional on actions, multiplying successive transition probabilities gives a trajectory probability. |

The closing synthesis at L238 follows from multiplying the action-conditioned transition probabilities over a feasible trajectory, then applying the specified discount to its reward sequence.

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/mdp.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Specifying P(s′,r|s,a) fixes the next outcome law given s,a. Earlier history can matter in a partially observed representation.

- Opening L11 (“A Markov decision process , or MDP , describes…”) → mdp-task, L60 (“A state has the Markov property if the current state and action…”).
- Opening L13 (“The Markov property means that once you know…”) → mdp-task, L60 (“A state has the Markov property if the current state and action…”).
- Opening L15 (“These chances let you compare moves without…”) → mdp-transitions, L121 (“Suppose tile 4 sometimes pays +10 and sometimes +12 . Reaching…”).
- Recap L7, probability-basics. Expectation is Σpᵢxᵢ for a finite distribution. For a fair die P(even)=1/2 and P(6|even)=1/3, illustrating restriction of the denominator. [Prerequisite lesson](../../../content/lessons/probability-basics.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mdp-task | L21 → L66, L22 → L54, L23 → L60 | L32, A game level with four tiles numbered 1 to 4, left to right. Start on… (visible labels include 1, −1, end) |
| mdp-transitions | L88 → L94, L89 → L121, L90 → L127 | L99, From tile 3 after choosing right, a blue upper branch reaches… (visible labels include tile 3, tile 4, end, reward −1) |
| mdp-discount | L162 → L170, L163 → L189, L164 → L205 | L173, Three right moves from tile 1 through 2 and 3 to terminal tile 4.… (visible labels include 1, reward −1, delay 2) |
