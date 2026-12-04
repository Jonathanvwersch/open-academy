# Bandits

[Sutton and Barto, §§2.1–2.4 and §2.7, upper-confidence-bound action selection](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| bandits-arm-values — tldr L18, explain L22, One observed reward per round L23, Use each arm's own rewards L29, worked L42 | Empirical means are 6/8=.75 versus 1/2=.5. These summarize sampled rewards rather than guaranteed future success. |
| bandits-add-bonus — tldr L65, explain L69, Score each arm L70, See how the bonus changes the choice L78, figure/accessible description L83, An arm can become worth another try L103, worked L108 | For c=1 and round 11, bonuses sqrt(ln11/8)=.5475 and sqrt(ln11/2)=1.095. The lower-mean B scores 1.595, above A 1.2975. Untried arms require explicit initialization. |
| bandits-run-round — tldr L131, explain L135, Try each arm once L136, Record the reward and count L140, Follow one round of updates L148, figure/accessible description L153, worked L167, Python L178 | One new success for B changes its count from 2 to 3 and sum 1 to 2. Only the chosen arm changes. Code printed chosen index 1, counts [8,3], sums [6,2]. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L219 | bandits-arm-values | Stationarity fixes reward distributions, not individual outcomes; only the selected arm supplies an observation. |
| Bullet 2, L220 | bandits-arm-values | With N>0, increasing S by r and N by 1 gives the updated mean (S+r)/(N+1). |
| Bullet 3, L221 | bandits-add-bonus | Doubling the observed count at fixed t reduces the UCB bonus by √2. Prior pulls avoid zero denominators. |
| Bullet 4, L222 | bandits-run-round | Unselected arms gain no reward observation. Their future scores can still change because the shared round number increases. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/bandits.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With equal reward estimates, a bonus proportional to √(log t/n) favors the arm with smaller positive visit count.

- Opening L11 (“A multi-armed bandit is a task in which you…”) → bandits-arm-values, L25 (“To compare arms in a multi-armed bandit , start with what each…”).
- Opening L13 (“Suppose a help app has two AI models that can…”) → bandits-add-bonus, L72 (“The upper confidence bound rule, or UCB , adds an exploration…”).
- Recap L7, exploration. For two actions and uniformly random exploration at ε=.2, a unique greedy action is selected with probability .8+.1=.9. Pure greed can miss an untried better action. [Prerequisite lesson](../../../content/lessons/exploration.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| bandits-arm-values | L19 → L25, L20 → L25, L21 → L25 | No embedded SVG |
| bandits-add-bonus | L66 → L72, L67 → L109, L68 → L72 | L83, Stacked bars for round 11. Model A has mean 0.75 and bonus about 0.55… (visible labels include Average, 0.55, 1.59) |
| bandits-run-round | L132 → L184, L133 → L142, L134 → L138 | L153, Choose one model, observe its reply reward, and update the total… (visible labels include Choose one model, Observe its reward, Update its total and…) |
