# Continuous actions

[Sutton and Barto, ch. 13](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) §13.7, Gaussian policy density and parameterization.

| Passage and checked fields | Verification |
|---|---|
| ca-gaussian-policy — tldr L20, explain L24, From discrete moves to real numbers L25, Keeping the spread positive L35, Sampling an action L43, figure/accessible description L52, worked L80 | For x=2 the policy mean is 4, standard deviation exp(0)=1. With ε=1.5 it samples 5.5 and evaluates a density .1295 there. A single point has zero probability for a continuous distribution. |
| ca-log-density — tldr L106, explain L110, Turning the Gaussian density into three terms L111, Multiple continuous actions at once L126, worked L135, Python L149 | Independent components permit adding their log densities. For (5,2), μ=(4,2), std=(1,2), the sum is −3.0310; executed code returned −3.031. |
| ca-mean-gradient — tldr L174, explain L178, Differentiating with respect to the mean L179, How three outcomes push the mean L199, figure/accessible description L208, worked L237 | With sampled a held fixed, ∂logπ/∂μ=(a−μ)/σ²=.5 at 6,4,2. Multiplying by x=2 gives score 1 and θμ=2.4 after the stated step. |
| ca-spread-gradient — tldr L263, explain L267, Differentiating with respect to the log standard deviation L268, figure/accessible description L282, Limitations of Gaussian policies L309, worked L316, Python L333 | Log-std derivative is normalized squared deviation minus one. At a=6,4.5 with μ=4,σ=1 the derivatives are 3,−.75; updated log spreads .6 and −.15 agree with code. For positive advantage, far samples widen and close samples narrow the policy. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
