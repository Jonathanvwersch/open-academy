# Logistic regression

[Goodfellow, Bengio and Courville, §6.2.2, sigmoid and softmax output units](https://www.deeplearningbook.org/contents/mlp.html)

| Passage and checked fields | Verification |
|---|---|
| lr-classification — tldr L25, explain L29, Two answers written as 0 and 1 L30, A score from one input L36, figure/accessible description L41, Why a score is not yet an answer L85, worked L88 | A binary target uses one affine logit. At x=6, w=1,b=−4 the score is 2, outside the probability range. |
| lr-sigmoid — tldr L109, explain L113, Squeezing a score between 0 and 1 L114, Three houses on the curve L124, figure/accessible description L133, From a probability to a decision L160, worked L165 | Sigmoid at scores −2,0,2 is approximately .119,.5,.881. For a .5 cutoff the decision boundary is score zero. |
| lr-binary-cross-entropy — tldr L189, explain L192, The loss for the observed label L193, How the loss responds to confidence L199, figure/accessible description L204, Three houses that sold L240, Why not squared error? L250, worked L253 | For a sale with score −2 the Bernoulli negative log-likelihood is log(1+exp(2))≈2.127. |
| lr-gradient — tldr L274, explain L278, The slope of the loss against the score L279, figure/accessible description L284, From the score to the weight and bias L339, One gradient descent step L347, worked L354 | Derivative with respect to logit is p−y. At x=2,y=1 this gives dw≈−1.762 and db≈−.881, increasing the next predicted probability. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L383 | lr-classification, lr-sigmoid | Any finite affine logit gives sigmoid strictly between zero and one; at score 2 it is about .881. |
| Bullet 2, L384 | lr-sigmoid | At threshold .5 the positive decision includes the zero logit under the stated tie convention. |
| Bullet 3, L385 | lr-binary-cross-entropy | For y=1 loss reduces to −ln p; even a correct label prediction with p=.6 incurs positive loss. |
| Bullet 4, L386 | lr-gradient | For feature x=2 and y=1 at p≈.119, the weight derivative is approximately −1.762, twice the bias derivative. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/logistic-regression.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Sigmoid(0)=.5 and sigmoid(ln 3)=.75. Its probability rises with the scalar score, with finite real input yielding strictly between 0 and 1.

- Opening L17 (“Logistic regression is a model that estimates…”) → lr-sigmoid, L122 (“Logistic regression estimates P(y=1\mid x) , the probability of…”).
- Opening L19 (“This lets us estimate how likely an email is to…”) → lr-sigmoid, L178 (“The model predicts that this house will sell within a month.”).
- Recap L7, linear-regression. For w=(2,−1), x=(3,4), b=1, prediction is 3. Writing many x as rows applies this same coefficient vector to every row. [Prerequisite lesson](../../../content/lessons/linear-regression.yaml).
- Recap L9, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).
- Recap L11, probability-basics. Expectation is Σpᵢxᵢ for a finite distribution. For a fair die P(even)=1/2 and P(6|even)=1/3, illustrating restriction of the denominator. [Prerequisite lesson](../../../content/lessons/probability-basics.yaml).
- Recap L13, chain-rule. If z=wx and L=z² then dL/dw=(2z)x. On two paths contributing to the same output the two partial derivatives add. [Prerequisite lesson](../../../content/lessons/chain-rule.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| lr-classification | L26 → L32, L27 → L79, L28 → L97 | L41, Six houses plotted by the number of viewings in the first week. The… (visible labels include −3, 4, score z = x − 4) |
| lr-sigmoid | L110 → L116, L111 → L122, L112 → L162 | L133, The green sigmoid curve of the chance of label 1 against the score z,… (visible labels include 2 viewings: 0.12, −4, chance of label 1, p) |
| lr-binary-cross-entropy | L190 → L195, L191 → L246 | L204, Loss against the probability given to the true label, from 0 to 1.… (visible labels include 0.88: loss 0.13, 4, grey dashed: squared…) |
| lr-gradient | L275 → L357, L276 → L360, L277 → L281 | L284, The red curve is the loss for a house with label 1, drawn against the… (visible labels include score 0, p = 0.5: slope…, −4, loss for a house with…) |
