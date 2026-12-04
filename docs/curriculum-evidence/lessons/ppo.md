# Proximal policy optimization

[Schulman et al., PPO §§2–5, Eqs. 5–7, 10–12, Algorithm 1](https://arxiv.org/pdf/1707.06347) · [GAE §3](https://arxiv.org/pdf/1506.02438)

| Passage and checked fields | Verification |
|---|---|
| ppo-advantage — tldr L21, explain L25, Train a critic to predict returns L26, Better or worse than usual L32, figure/accessible description L43, worked L75 | One-step TD error at tile 2 is −1+.9×9−7=.1 right or −1+.9×5−7=−3.5 left. Terminal continuation is zero. |
| ppo-gae — tldr L100, explain L104, Estimate advantage from one move or a full run L105, Adding up the one-step errors L111, worked L140 | For γ=.9,λ=.5, TD errors .3,.1,1 give backward GAE 1,.55,.5475. With λ=1 the first estimate is 1.2 and λ=0 uses the one-step errors. |
| ppo-ratio — tldr L193, explain L198, Reusing a batch L199, The probability ratio L205, The surrogate objective L213, Nothing limits the change L228, worked L233 | The ratio is current probability divided by the fixed collection probability of the sampled action. At initialization it is one. The surrogate adjusts sampled actions, not the state distribution. |
| ppo-clip — tldr L281, explain L285, Clipping the ratio L286, What the minimum does L294, figure/accessible description L297, Why stop giving extra credit? L342, worked L345 | Taking the smaller clipped/unclipped score yields a plateau only above 1+c for positive advantage or below 1−c for negative advantage. It bounds the incentive on one term; parameter sharing can still move probabilities. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
