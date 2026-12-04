# Information theory

[Goodfellow, Bengio and Courville, §3.13, information theory](https://www.deeplearningbook.org/contents/prob.html)

| Passage and checked fields | Verification |
|---|---|
| it-surprise — tldr L22, explain L27, Rare outcomes tell us more L28, figure/accessible description L37, Measure surprise with a base-two logarithm L52, Why a logarithm? L62, worked L69 | Self-information is −log₂p. Probabilities .5 and .25 give 1 and 2 bits and independent-event surprises add. |
| it-entropy — tldr L91, explain L95, From one day to many L96, Outcomes that never happen L106, Compare different distributions L110, figure/accessible description L117, worked L141 | Weighting surprises by (.5,.25,.25) yields 1.5 bits. A zero-mass outcome contributes zero by the limiting convention. |
| it-cross-entropy — tldr L164, explain L168, Score one day's forecast L169, Average the daily losses L189, What if the forecast assigns zero probability? L197, worked L200 | Forecast (.25,.25,.5) produces weighted log loss 1.75 bits in the 50,25,25 frequency example. Zero forecast mass on an actual outcome makes population cross-entropy infinite. |
| it-kl — tldr L223, explain L227, Compare with the baseline L228, Swap actual and forecast probabilities L241, Why lowering cross-entropy helps L252, worked L255 | H(p,q)−H(p)=.25 bits for that weather forecast. A point mass against a fair coin has KL 1 bit; reversing them gives infinite KL. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L279 | it-surprise, it-entropy | The probabilities .5,.25,.25 yield surprises 1,2,2 bits and weighted average 1.5 bits. |
| Bullet 2, L280 | it-cross-entropy | Forecast masses .25,.25,.5 over the same actual categories give H(p,q)=1.75 bits. |
| Bullet 3, L281 | it-cross-entropy | A realized class with q=.25 costs two bits. Zero q on an outcome with positive p makes expected log loss infinite. |
| Bullet 4, L282 | it-kl | For that forecast KL=1.75−1.5=.25 bits. Reversing distribution order is generally different. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/information-theory.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For a known class with predicted probability 1/4, its log loss is ln 4 nats or 2 bits. Cross-entropy averages these surprises according to the target distribution.

- Opening L13 (“Information theory measures surprise, meaning…”) → it-entropy, L104 (“The entries p_1,p_2 are the probabilities of the first and…”).
- Opening L15 (“A weather app predicts each day's main weather…”) → it-entropy, L98 (“Now that we know how to score a single day's weather, how do we…”).
- Opening L17 (“Entropy averages the surprise of each outcome…”) → it-kl, L232 (“Kullback–Leibler divergence , or KL divergence , measures the…”).
- Recap L7, probability-basics. Expectation is Σpᵢxᵢ for a finite distribution. For a fair die P(even)=1/2 and P(6|even)=1/3, illustrating restriction of the denominator. [Prerequisite lesson](../../../content/lessons/probability-basics.yaml).
- Recap L9, derivatives. For positive a=4,b=8, log₂(ab)=5=2+3; in general exponent addition proves log(ab)=log a+log b. [Prerequisite lesson](../../../content/lessons/derivatives.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| it-surprise | L23 → L56, L24 → L32, L25 → L60, L26 → L68 | L37, Surprise in bits versus probability: 1/8 gives 3 bits, 1/4 gives 2,… (visible labels include Surprise (bits), 1/4, 0) |
| it-entropy | L92 → L98, L93 → L100, L94 → L140 | L117, Probability bars for red certain, a fair coin, weather and four equal… (visible labels include Bar height = probability…, Weather, 2 bits) |
| it-cross-entropy | L165 → L175, L166 → L187, L167 → L199 | No embedded SVG |
| it-kl | L224 → L256, L225 → L230, L226 → L254 | No embedded SVG |
