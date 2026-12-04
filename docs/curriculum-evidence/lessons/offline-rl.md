# Offline reinforcement learning

[Fujimoto et al., §§3–4, extrapolation error and batch-constrained actions](https://arxiv.org/pdf/1812.02900) · [Sutton and Barto, §5.5 importance sampling](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| orl-fixed-log — tldr L20, explain L24, What the log can tell us L25, A reply missing from the log can raise the Q-learning target L31, figure/accessible description L42, How a new policy shifts what we see L57, worked L60 | Using a dataset without new environment interaction leaves unobserved actions uncertain. Maximizing over one supported value 4 and unsupported estimate 10 yields target 5 at γ=.5, even if the unseen action is poor. |
| orl-limit-actions — tldr L80, explain L84, Which replies can compete? L85, figure/accessible description L92, Using the behaviour policy's replies L103, How offline algorithms use the log L107, What the log may miss L115, worked L118, Python L127 | Restricting the toy successor choice to its observed action yields .5×4=2 as confirmed by code. Support restriction can exclude genuinely beneficial actions; the example does not assign their true values. |
| orl-reweight-log — tldr L147, explain L151, Evaluate a policy from past decisions L152, Give each logged reward a weight L156, When the estimate can mislead L164, worked L175, Python L187 | Ratios π/behavior are 2 and 2/3. On the four records, ordinary importance sampling gives (2×8+2/3×6)/4=5, confirmed by code. Requires correct propensities and positive logging probability for every candidate action used. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
