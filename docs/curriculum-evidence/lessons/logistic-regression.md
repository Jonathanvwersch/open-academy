# Logistic regression

[Goodfellow, Bengio and Courville, §6.2.2, sigmoid and softmax output units](https://www.deeplearningbook.org/contents/mlp.html)

| Passage and checked fields | Verification |
|---|---|
| lr-classification — tldr L25, explain L29, Two answers written as 0 and 1 L30, A score from one input L36, figure/accessible description L41, Why a score is not yet an answer L85, worked L88 | A binary target uses one affine logit. At x=6, w=1,b=−4 the score is 2, outside the probability range. |
| lr-sigmoid — tldr L109, explain L113, Squeezing a score between 0 and 1 L114, Three houses on the curve L124, figure/accessible description L133, From a probability to a decision L160, worked L165 | Sigmoid at scores −2,0,2 is approximately .119,.5,.881. For a .5 cutoff the decision boundary is score zero. |
| lr-binary-cross-entropy — tldr L189, explain L192, The loss for the observed label L193, How the loss responds to confidence L199, figure/accessible description L204, Three houses that sold L240, Why not squared error? L250, worked L253 | For a sale with score −2 the Bernoulli negative log-likelihood is log(1+exp(2))≈2.127. |
| lr-gradient — tldr L274, explain L278, The slope of the loss against the score L279, figure/accessible description L284, From the score to the weight and bias L339, One gradient descent step L347, worked L354 | Derivative with respect to logit is p−y. At x=2,y=1 this gives dw≈−1.762 and db≈−.881, increasing the next predicted probability. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
