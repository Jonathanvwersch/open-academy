# Bandits

[Sutton and Barto, §§2.1–2.4 and §2.7, upper-confidence-bound action selection](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| bandits-arm-values — tldr L18, explain L22, One observed reward per round L23, Use each arm's own rewards L29, worked L42 | Empirical means are 6/8=.75 versus 1/2=.5. These summarize sampled rewards rather than guaranteed future success. |
| bandits-add-bonus — tldr L65, explain L69, Score each arm L70, See how the bonus changes the choice L78, figure/accessible description L83, An arm can become worth another try L103, worked L108 | For c=1 and round 11, bonuses sqrt(ln11/8)=.5475 and sqrt(ln11/2)=1.095. The lower-mean B scores 1.595, above A 1.2975. Untried arms require explicit initialization. |
| bandits-run-round — tldr L131, explain L135, Try each arm once L136, Record the reward and count L140, Follow one round of updates L148, figure/accessible description L153, worked L167, Python L178 | One new success for B changes its count from 2 to 3 and sum 1 to 2. Only the chosen arm changes. Code printed chosen index 1, counts [8,3], sums [6,2]. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
