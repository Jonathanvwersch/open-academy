# Probability basics

[Goodfellow, Bengio and Courville, §§3.3–3.9, distributions, conditioning and Gaussian variables](https://www.deeplearningbook.org/contents/prob.html)

| Passage and checked fields | Verification |
|---|---|
| pb-events — tldr L15, explain L20, Six faces of a die L21, figure/accessible description L28, Events and their probability L51, Counting past cases L67, worked L72 | Two faces out of six give P(at least 5)=1/3 for a fair die. Empirical 9/20 estimates the sale rate .45. |
| pb-distributions — tldr L98, explain L102, From outcomes to numbers L103, figure/accessible description L110, Random variables and distributions L137, Chances of several values L145, worked L153 | Offers have relative frequencies (.2,.3,.4,.1) summing to one. Spinner sectors representing the same outcome aggregate. |
| pb-expectation — tldr L179, explain L183, Averaging many spins L184, The expected value L193, The balance point L201, figure/accessible description L206, worked L234 | The spinner mean is .75. The sales distribution gives .3+.8+.3=1.4 offers. |
| pb-conditional — tldr L256, explain L260, Ruling out faces L261, figure/accessible description L268, Conditional probability L290, When knowing changes nothing L304, worked L309, The chance of both events L323 | Conditioning a fair die on ≥4 leaves 4,5,6 so even probability is 2/3. The conditional ratio needs a positive denominator. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L354 | pb-events | The complement has probability 1−P(A). Empirical frequencies estimate population values when the cases are informative for the target population. |
| Bullet 2, L355 | pb-distributions | Summing the masses for outcomes producing the same numerical value gives the random-variable distribution. |
| Bullet 3, L356 | pb-expectation | Weighting offer counts gives 1.4 even though no individual count can equal 1.4. Repeated-sample averaging needs suitable sampling assumptions. |
| Bullet 4, L357 | pb-conditional | For a fair die P(even | at least 4)=2/3. Independence instead requires joint probability to equal the product of the marginals. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/probability-basics.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Expectation is Σpᵢxᵢ for a finite distribution. For a fair die P(even)=1/2 and P(6|even)=1/3, illustrating restriction of the denominator.

- Opening L8 (“Probability measures how likely something is to…”) → pb-events, L53 (“Let's call the event "at least 5" A . Its probability , written…”).
- Opening L10 (“In machine learning, a model can use past sales…”) → pb-conditional, L263 (“The conditional probability of an event is its chance after we…”).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| pb-events | L16 → L23, L17 → L23, L18 → L53, L19 → L60 | L28, A row of six die faces numbered 1 to 6. Faces 5 and 6 are highlighted… (visible labels include One roll of a fair die:…, 4, at least 5: 2/6 = 1/3) |
| pb-distributions | L99 → L105, L100 → L139, L101 → L152 | L110, A spinner with four equal sectors labelled 0, 0, 1 and 2, beside a… (visible labels include The spinner: four equal…, 1/2, value of X (points)) |
| pb-expectation | L180 → L233, L181 → L237, L182 → L190 | L206, The spinner distribution as a bar chart over values 0, 1 and 2 with… (visible labels include Bar heights are the…, balance point 0.75, plain average of 0, 1, 2…) |
| pb-conditional | L257 → L308, L258 → L263, L259 → L308 | L268, Six die faces. Faces 1, 2 and 3 are greyed out as ruled out; faces 4,… (visible labels include You learn the roll is at…, 4, After: even is 2 of the…) |
