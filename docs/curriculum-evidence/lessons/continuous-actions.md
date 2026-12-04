# Continuous actions

[Sutton and Barto, ch. 13](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) §13.7, Gaussian policy density and parameterization.

| Passage and checked fields | Verification |
|---|---|
| ca-gaussian-policy — tldr L20, explain L24, From discrete moves to real numbers L25, Keeping the spread positive L35, Sampling an action L43, figure/accessible description L52, worked L80 | For x=2 the policy mean is 4, standard deviation exp(0)=1. With ε=1.5 it samples 5.5 and evaluates a density .1295 there. A single point has zero probability for a continuous distribution. |
| ca-log-density — tldr L106, explain L110, Turning the Gaussian density into three terms L111, Multiple continuous actions at once L126, worked L135, Python L149 | Independent components permit adding their log densities. For (5,2), μ=(4,2), std=(1,2), the sum is −3.0310; executed code returned −3.031. |
| ca-mean-gradient — tldr L174, explain L178, Differentiating with respect to the mean L179, How three outcomes push the mean L199, figure/accessible description L208, worked L237 | With sampled a held fixed, ∂logπ/∂μ=(a−μ)/σ²=.5 at 6,4,2. Multiplying by x=2 gives score 1 and θμ=2.4 after the stated step. |
| ca-spread-gradient — tldr L263, explain L267, Differentiating with respect to the log standard deviation L268, figure/accessible description L282, Limitations of Gaussian policies L309, worked L316, Python L333 | Log-std derivative is normalized squared deviation minus one. At a=6,4.5 with μ=4,σ=1 the derivatives are 3,−.75; updated log spreads .6 and −.15 agree with code. For positive advantage, far samples widen and close samples narrow the policy. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L360 | ca-gaussian-policy | Exponentiating log spread makes σ positive and produces a correctly normalized real-valued density. |
| Bullet 2, L361 | ca-log-density | Taking the logarithm of a product of independent coordinate densities turns it into the sum of log densities. |
| Bullet 3, L362 | ca-mean-gradient | Differentiating the quadratic and −log σ terms gives (a−μ)/σ² and (a−μ)²/σ²−1, respectively. |
| Bullet 4, L363 | ca-spread-gradient | Clipping maps a whole tail to one boundary point. Its probability mass differs from the uncensored Gaussian density at that point. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/continuous-actions.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For a Gaussian policy with positive σ, an individual real action has zero point mass and a well-defined density. The sampled action may need separate handling under action bounds.

- Opening L13 (“A Gaussian policy is a stochastic policy…”) → ca-gaussian-policy, L29 (“A Gaussian policy maps each state s and parameter vector…”).
- Opening L15 (“In the policy-gradients lesson, the agent chose…”) → ca-mean-gradient, L181 (“For continuous actions, the log-derivative trick from our…”).
- Recap L7, policy-gradients. A sampled score-function term is (G−b)∇log π(a|s). Positive advantage favors that action locally. An action-independent baseline has zero expected score contribution conditional on state. [Prerequisite lesson](../../../content/lessons/policy-gradients.yaml).
- Recap L9, gaussian-distribution. A Gaussian density integrates to one. Its height need not be ≤1, and mass in an interval is an integral. Center μ and positive scale σ determine its symmetric shape. [Prerequisite lesson](../../../content/lessons/gaussian-distribution.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ca-gaussian-policy | L21 → L29, L22 → L37, L23 → L45 | L52, Two Gaussian policy density curves centred at mean 4. The blue curve… (visible labels include density π(a s), −2, action a) |
| ca-log-density | L107 → L113, L108 → L128, L109 → L130 | No embedded SVG |
| ca-mean-gradient | L175 → L243, L176 → L238, L177 → L191 | L208, A Gaussian policy bell centred at mean 4 with standard deviation 2… (visible labels include μ = 4, 2, action a) |
| ca-spread-gradient | L264 → L270, L265 → L350, L266 → L315 | L282, Plot of z squared minus 1 against distance in standard deviations z… (visible labels include ∂ ln π / ∂ θ_σ = z² − 1, −1, z) |
