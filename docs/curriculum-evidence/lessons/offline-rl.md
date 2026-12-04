# Offline reinforcement learning

[Fujimoto et al., §§3–4, extrapolation error and batch-constrained actions](https://arxiv.org/pdf/1812.02900) · [Sutton and Barto, §5.5 importance sampling](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| orl-fixed-log — tldr L20, explain L24, What the log can tell us L25, A reply missing from the log can raise the Q-learning target L31, figure/accessible description L42, How a new policy shifts what we see L57, worked L60 | Using a dataset without new environment interaction leaves unobserved actions uncertain. Maximizing over one supported value 4 and unsupported estimate 10 yields target 5 at γ=.5, even if the unseen action is poor. |
| orl-limit-actions — tldr L80, explain L84, Which replies can compete? L85, figure/accessible description L92, Using the behaviour policy's replies L103, How offline algorithms use the log L107, What the log may miss L115, worked L118, Python L127 | Restricting the toy successor choice to its observed action yields .5×4=2 as confirmed by code. Support restriction can exclude genuinely beneficial actions; the example does not assign their true values. |
| orl-reweight-log — tldr L147, explain L151, Evaluate a policy from past decisions L152, Give each logged reward a weight L156, When the estimate can mislead L164, worked L175, Python L187 | Ratios π/behavior are 2 and 2/3. On the four records, ordinary importance sampling gives (2×8+2/3×6)/4=5, confirmed by code. Requires correct propensities and positive logging probability for every candidate action used. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L206 | orl-fixed-log | A fixed log cannot reveal a missing action’s consequence without modeling or extrapolation assumptions. |
| Bullet 2, L207 | orl-limit-actions | Max-Q can select an inflated value for an unsupported next action and propagate it in the target. |
| Bullet 3, L208 | orl-limit-actions | A support constraint removes actions from competition; a conservative value penalty instead changes score estimates. |
| Bullet 4, L209 | orl-reweight-log | E_b[rπ/b] equals E_π[r] under support and comparable rewards. If b=0 where π>0, the necessary outcomes are absent. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/offline-rl.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A fixed behavior dataset can omit entire state–action pairs. Their values are unconstrained by direct observed returns, so choosing high estimated values off support can lead to errors.

- Opening L13 (“Offline reinforcement learning learns a policy…”) → orl-fixed-log, L27 (“In offline RL, the learner trains on a fixed log. Each row shows…”).
- Opening L15 (“Suppose you want to improve a support chatbot…”) → orl-fixed-log, L29 (“Imagine a support chatbot. In a new conversation it can ask for…”).
- Recap L7, imitation-learning. Behavior cloning's per-example target is the demonstrator's recorded action. An inaccurate demonstration can therefore be reinforced even if its environmental return is poor. [Prerequisite lesson](../../../content/lessons/imitation-learning.yaml).
- Recap L9, q-learning. For a nonterminal transition the target is r+γ max_a Q(s′,a); for a terminal transition it is r. A step of size α moves the sampled entry α times its target error. [Prerequisite lesson](../../../content/lessons/q-learning.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| orl-fixed-log | L21 → L29, L22 → L59, L23 → L68 | L42, Ask for details earns zero and leads to details received. At details… (visible labels include Ask for details, Help link: 4 (logged), Maximum: 10) |
| orl-limit-actions | L81 → L87, L82 → L109, L83 → L113 | L92, At details received, the logged help link, scored 4, is inside the… (visible labels include Details received, Allowed replies, Help link: 4 (chosen), Form: 10 (outside)) |
| orl-reweight-log | L148 → L178, L149 → L160, L150 → L168 | No embedded SVG |
