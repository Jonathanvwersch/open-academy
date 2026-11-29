# Probability basics

### What is probability?

Probability measures how likely something is to happen on a scale from 0 to 1. An impossible result has probability 0, and a certain result has probability 1.

In machine learning, a model can use past sales to predict the chance that a house will sell above asking. If we learn that the house has already received two offers, we can update that prediction. We'll work out what those chances mean and how to find them.

## 1. Measure how likely something is

**In short**

- An outcome is one possible result, like rolling a five.
- An event groups outcomes that meet a condition, like rolling at least five.
- Its probability says how likely it is on a scale from zero to one.
- Subtracting that probability from one gives the chance that it will not happen.

### Six faces of a die

An **outcome** is one possible result. An **event** is a set of outcomes that meet a condition. Let's make that concrete with one roll of a fair six-sided die. There are six possible outcomes, each equally likely.

To roll at least 5, we need one of the two highlighted faces, 5 or 6. We'd expect that on about two out of every six rolls.

A row of six die faces numbered 1 to 6. Faces 5 and 6 are highlighted because they count as at least 5, 2 of 6 faces, which is 1/3. Faces 1 to 4 do not count, 4 of 6 faces, which is 2/3

### Events and their probability

Let's call the event "at least 5" $A$. Its **probability**, written $P(A)$ and read "the probability of $A$", is a number from 0 to 1 that says how likely the event is. When every outcome is equally likely, it's the fraction of the outcomes that are in the event:

$$P(A)=\frac{\text{number of outcomes in }A}{\text{number of all outcomes}}$$

For the die, count the two faces and simplify:
$$\begin{aligned}P(\text{at least 5})&=\frac26 &&\text{count faces that qualify}\\&=\frac13 &&\text{simplify the fraction}\end{aligned}$$

The **complement** of $A$, written "not $A$", is the event containing every outcome outside $A$. The first group takes up two sixths of the faces and the complement takes up the other four sixths. Together they cover all six faces, so their fractions add up to one whole. The same rule holds for any event and its complement, because every outcome contributes its chance to exactly one of the two groups.

$$P(\text{not }A)=1-P(A)$$

Here that's
$$P(\text{not }A)=1-\frac13=\frac23.$$

### Counting past cases

The **relative frequency** of an event is the fraction of observed cases that were in it. We can use it to estimate a probability when we can't list equally likely outcomes. If we're predicting sales in a particular neighbourhood, for example, it helps to use past sales from that neighbourhood. The cases should come from similar conditions and one result shouldn't affect the next.

Be careful about trusting an estimate from a few tries. Suppose two of your first six rolls are at least 5. Your estimate is $\frac26$, which equals the true chance of $\frac13$. If the next roll is a 2, the estimate drops to $\frac27$ and is farther from the true chance. Over many rolls made under the same conditions, with each roll unaffected by the others, the fraction tends to settle near $\frac13$.

**Worked example**

Let's estimate how likely a house sale is to go above its asking price, using the records of 20 past sales. Of those 20 sales, 9 sold above asking.

1. **Name the event.** Giving the event a letter keeps the working short.
   $$A=\text{the sale is above asking}$$

2. **Divide the sales in the event by all the sales.** The relative frequency of $A$ is our estimate of its probability, so we write $\approx$, which means "about".
   $$P(A)\approx\frac{9}{20}=0.45$$

3. **Subtract from 1 for the complement.** The remaining sales make up the rest of the record, so the two fractions add up to 1.
   $$P(\text{not }A)\approx1-0.45=0.55$$

4. **Check by counting.** Count the remaining sales, then find their fraction.
   $$\begin{aligned}20-9&=11 &&\text{sales that were not above asking}\\\frac{11}{20}&=0.55 &&\text{their share of all sales}\end{aligned}$$

So from these records, a sale is a little less likely than not to go above asking.

**Problem 1**

What is an event?

- The total number of observations in a dataset
- One outcome chosen without any condition
- A number assigned to every possible outcome
- A set of outcomes that meet a stated condition

**Problem 2**

In the worked example, why does $1-0.45$ give the chance that a sale is not above asking?

- Subtracting from 1 turns the count of 9 sales into a probability.
- An event and its complement always have equal chances of one half.
- The 1 stands for the one sale being predicted, minus the rest.
- Every sale is either above asking or not, so the two chances add to 1.

## 2. Find chances for offer counts

**In short**

- A random variable is a rule that gives each outcome a number, such as the number of offers a house gets.
- If we can list all its possible values, a table can pair each value with its chance.
- Adding the probabilities of the values we want gives their combined chance.

### From outcomes to numbers

A **random variable** $X$ is a rule that assigns a number to each possible outcome. We don't know which outcome will happen, but the rule gives the same number whenever that outcome occurs. For a house sale, the rule might be to count the offers. The **distribution** tells us the chance that the number meets a condition, such as having at least two offers.

Let's picture it with a game spinner. It has four equal sectors but only three labels, because 0 points is printed on two sectors, and 1 point and 2 points on one each. Each spin is equally likely to stop in any sector. On the left of the picture is the spinner, and on the right is a bar for each number of points, as tall as its chance.

A spinner with four equal sectors labelled 0, 0, 1 and 2, beside a bar chart of its distribution: value 0 has probability 1/2, value 1 has probability 1/4 and value 2 has probability 1/4

Two of the four sectors show 0, so 0 points has chance $\frac24=\frac12$. One point and two points each have chance $\frac14$.

### Random variables and distributions

When there are only finitely many values, we can list each one with its probability in a table. For the spinner, one entry is $P(X=1)$, read "the probability that $X$ equals 1", which here is $\frac14$.

Each entry is a probability, so it is between 0 and 1. The entries add to 1 because every spin lands in exactly one row of the table.

$$\begin{aligned}P(X=0)+P(X=1)+P(X=2)&=\frac12+\frac14+\frac14 &&\text{insert each chance}\\&=1 &&\text{check their sum}\end{aligned}$$

### Chances of several values

We can also ask about "at least 1 point", written $X\ge1$, where $\ge$ means "is at least". This event covers spins giving 1 or 2 points, so add their chances:
$$\begin{aligned}P(X\ge1)&=P(X=1)+P(X=2) &&\text{include both values}\\&=\frac14+\frac14 &&\text{substitute their chances}\\&=\frac12 &&\text{add}\end{aligned}$$

Be careful not to give each value the same chance just because there are three values. Each of the four sectors is equally likely, and 0 appears twice, so it's twice as likely as each other value.

A measurement like download time can vary smoothly, taking any value in a range. We call that a **continuous** quantity. Its distribution can tell us the chance of a download taking between 2 and 3 seconds. That range can have a positive chance even when any one exact time has probability zero.

**Worked example**

Let's estimate the distribution of the number of offers a house gets, from the same 20 past sales. Of those sales, 4 got no offers, 6 got 1 offer, 8 got 2 offers and 2 got 3 offers. Let $X$ be the number of offers a sale gets.

1. **Divide the count for 0 offers by all 20 sales.** As in the last step, the relative frequency of a value is our estimate of its probability.
   $$P(X=0)\approx\frac{4}{20}=0.2$$

2. **Do the same for 1, 2 and 3 offers.** Dividing $6$, $8$ and $2$ by $20$ gives the other three entries.
   $$\begin{aligned}P(X=1)&\approx6/20=0.3 &&\text{one offer}\\P(X=2)&\approx8/20=0.4 &&\text{two offers}\\P(X=3)&\approx2/20=0.1 &&\text{three offers}\end{aligned}$$

3. **Check that they add up to 1.** Every sale got exactly one number of offers, so no chance should be missing.
   $$0.2+0.3+0.4+0.1=1$$

4. **Add the values that count as at least two.** "At least two offers", written $X\ge2$, covers the values 2 and 3.
   $$P(X\ge2)\approx0.4+0.1=0.5$$

So about half of these sales got at least two offers.

**Problem 1**

What does the probability table for a random variable with finitely many values list?

- Every value it can take, with the probability of each
- The outcomes of one event and of its complement
- The average of all the values it can take
- Only its most likely value, with that value's probability

**Problem 2**

In the spinner picture, why is $P(X=0)$ equal to $1/2$ rather than $1/3$?

- The 0 is printed on two of the four equal sectors, so it covers half the spinner.
- The chances must add to 1, so the first value listed gets half.
- Two of the three values, 0 and 1, give fewer than 2 points.
- The smallest value of a random variable is always the most likely one.

## 3. Average the results over many tries

**In short**

- Over many tries, more likely values appear more often.
- To find the long-run average, multiply each value by how often it comes up as a fraction of all tries, then add.
- Using the probabilities for those fractions gives the expected value.

### Averaging many spins

The **expected value** is the average you'd get if each value occurred in proportion to its chance. More likely values count more in that average. Let's see what that means for the points per spin on the spinner from the last step.

Imagine 400 spins. About 200 stop on 0, 100 on 1 and 100 on 2. Count the points, then divide by the number of spins:
$$\begin{aligned}0\times200+1\times100+2\times100&=300 &&\text{approximate total points}\\300/400&=0.75 &&\text{points per spin}\end{aligned}$$
Each count divided by 400 is the fraction of spins that gave that value. Here those fractions match the spinner's probabilities:
$$\begin{aligned}\frac{0\times200+1\times100+2\times100}{400}&=0\times\frac12+1\times\frac14+2\times\frac14 &&\text{divide each count by }400\\&=0.75 &&\text{add the products}\end{aligned}$$

### The expected value

We write the expected value of a random variable $X$ as $E[X]$. When there are finitely many values, multiply each value by its probability and add the products:

$$E[X]=x_1\,P(X=x_1)+x_2\,P(X=x_2)+\dots$$

Here $x_1$, $x_2$ and so on are the possible values, and the dots mean we include every value.

### The balance point

Imagine each bar is a weight on a plank, as heavy as its probability. A bar's pull is its weight times its distance from the green support. With the support at 0, the total pull to the right is the expected value: each distance is the point total. Moving the support right reduces the net pull to the right by the distance moved, because the weights add to 1. So moving the support $0.75$ units balances the plank.

The spinner distribution as a bar chart over values 0, 1 and 2 with heights 1/2, 1/4 and 1/4. A green triangle under the axis at 0.75 is the point where the chart balances; a red dashed mark at 1 shows the plain average of the three values

Moving the weight moves the balance point. Here are two other spinners to compare:

- With four equal sectors marked 0, 1, 2 and 2, half the weight sits at 2 and pulls the balance point to the right:
  $$0\times\frac14+1\times\frac14+2\times\frac12=1.25.$$
- With three equal sectors marked 0, 1 and 2, each value has the same chance. The expected value is the ordinary average of those three numbers, $1$.

Be careful not to expect $0.75$ points on a single spin. The average gets close to $0.75$ over many spins of the original spinner when one spin's result doesn't affect the others.

**Worked example**

Let's find the expected number of offers per sale, using the distribution we estimated from the 20 past sales in the last step, $P(X=0)=0.2$, $P(X=1)=0.3$, $P(X=2)=0.4$ and $P(X=3)=0.1$.

1. **Multiply each value by its probability.** Each product is that value's share of the average.
   $$\begin{aligned}0\times0.2&=0 &&\text{share from zero offers}\\1\times0.3&=0.3 &&\text{share from one offer}\\2\times0.4&=0.8 &&\text{share from two offers}\\3\times0.1&=0.3 &&\text{share from three offers}\end{aligned}$$

2. **Add the products.** Their sum is the expected value.
   $$E[X]=0+0.3+0.8+0.3=1.4$$

3. **Add the expected offers across sales.** To get an expected total, add the average contribution from each sale. This works even if the offer counts affect one another: averaging a sum gives the sum of the separate averages. With 100 similar sales, we're adding $1.4$ a hundred times.
   $$100\times1.4=140$$

So a sale like these gets $1.4$ offers on average, even though no single sale gets $1.4$ offers.

**Problem 1**

How do you find the expected value of a random variable from its finite probability table?

- Pick the value that has the largest probability
- Add up its possible values and divide by how many there are
- Add up the probabilities of all its possible values
- Multiply each value by its probability, then add the results

**Problem 2**

In the spinner picture, why is $E[X]=0.75$ rather than the plain average of the values, 1?

- An expected value always lies below the middle of the possible values.
- The expected value subtracts the chance of 2 points from the plain average.
- The value 0 has twice the chance of each other value, so it pulls the average down.
- The value 0 adds nothing to the sum, so its sector can be ignored.

## 4. Update a chance with new information

**In short**

- New information rules out some possible outcomes.
- A conditional probability is the chance of an event after taking that information into account.
- Events are independent if knowing one happened leaves the other's chance unchanged.
- When that chance stays the same, the chance of both happening is the product of their chances.

### Ruling out faces

The **conditional probability** of an event is its chance after we learn that another event happened. How likely is a house to sell above asking once we know it has at least two offers?

Let's go back to one roll of a fair die. The chance of an even number (2, 4 or 6) is $\frac36=\frac12$. Now someone peeks and tells us the roll is at least 4. In the picture, faces 1, 2 and 3 are greyed out because they're ruled out, and the orange box holds the three faces that are left. Two of those three, 4 and 6, are even, so the chance of even is now $\frac23$.

Six die faces. Faces 1, 2 and 3 are greyed out as ruled out; faces 4, 5 and 6 sit inside an orange dashed box for the known event, at least 4. Even faces 4 and 6 are highlighted in blue: 2 of the 3 remaining faces, so the chance of even rises from 1/2 to 2/3

### Conditional probability

Let $A$ mean rolling an even number and $B$ mean rolling at least 4. We write $P(A\mid B)$ for "the probability of $A$ given $B$". The **joint probability** $P(A\text{ and }B)$ is the chance of both events happening. To find the conditional chance, divide that joint probability by the chance of $B$. We need $P(B)>0$, meaning $B$ has a probability greater than zero, so we can divide by it.

$$P(A\mid B)=\frac{P(A\text{ and }B)}{P(B)}$$

On the die, what fraction of the faces in the orange box are even? This count gives the exact chance because the faces are equally likely. We can use the same approach with similar past sales to estimate a chance.

$$P(A\mid B)=\frac{\text{number of outcomes in both }A\text{ and }B}{\text{number of outcomes in }B}\quad\text{(equally likely outcomes)}$$

For the die, $P(\text{even}\mid\text{at least 4})=\frac23$.

Be careful not to swap the two events. The event after the vertical bar is the one we know, and it decides which outcomes we keep. $P(\text{even}\mid\text{rolled 6})=1$, because 6 is even, but $P(\text{rolled 6}\mid\text{even})=\frac13$, because 6 is one of three even faces.

### When knowing changes nothing

Sometimes the extra fact doesn't help. Knowing the roll is at most 4 leaves faces 1, 2, 3 and 4, of which two are even:
$$\begin{aligned}P(\text{even}\mid\text{at most 4})&=\frac24 &&\text{count within the remaining faces}\\&=\frac12 &&\text{simplify}\end{aligned}$$
The chance stayed the same. We call two events **independent** when knowing that one happened leaves the chance of the other unchanged. If $B$ has a positive chance, we can check this by seeing whether $P(A\mid B)=P(A)$.

**Worked example**

Let's check whether knowing the number of offers changes the chance of selling above asking, using the same 20 past sales. Of the 10 sales that got at least two offers, 7 sold above asking. Let $A$ be "the sale is above asking" and $B$ be "the sale got at least two offers".

1. **Estimate the chance of $A$ with nothing else known.** As in the first step, 9 of the 20 sales were above asking.
   $$P(A)\approx\frac{9}{20}=0.45$$

2. **Keep only the sales in $B$.** Knowing $B$ rules out the other 10 sales, so we count the above-asking sales among the 10 that are left.
   $$P(A\mid B)\approx\frac{7}{10}=0.7$$

3. **See how much the two groups differ.** We already saw that two offers or more raise the estimate. To compare directly with houses that got fewer offers, subtract the known counts and estimate the chance in that group too.
   $$\begin{aligned}20-10&=10 &&\text{sales outside }B\\9-7&=2 &&\text{above-asking sales outside }B\\P(A\mid\text{not }B)&\approx\frac{2}{10}=0.2 &&\text{divide within that group}\end{aligned}$$

In these records, the estimated chance of selling above asking is $0.7$ with at least two offers and $0.2$ with fewer. That gap suggests that knowing which group a sale is in helps us predict its outcome. With estimates from past cases, a small gap can happen by chance.

### The chance of both events

In the die picture, let $A$ mean even and $B$ mean at least 4. The orange box holds half the faces. Two thirds of that half are even. Taking two thirds of a half means multiplying, which gives the fraction of all faces that meet both conditions:
$$P(A\text{ and }B)=\frac12\times\frac23=\frac13.$$

The same multiplication works for any events with $P(B)>0$. Start with the conditional probability formula and multiply both sides by $P(B)$:
$$P(A\text{ and }B)=P(B)\,P(A\mid B).$$

If knowing $B$ leaves the chance of $A$ unchanged, replace $P(A\mid B)$ with $P(A)$. That gives the product test for independence:
$$P(A\text{ and }B)=P(A)\,P(B).$$

When $P(B)$ is positive, dividing both sides of the test by $P(B)$ takes us back to $P(A\mid B)=P(A)$. The product test also covers the case where $P(B)=0$. Then the chance of both events is zero, and so is the product.

For a numerical example of independence, let $A$ mean even and $B$ mean at most 4 on the same fair die.

1. **Find each chance.** Three faces are even and four are at most 4.
   $$P(A)=\frac12,\qquad P(B)=\frac23.$$

2. **Multiply the independent chances.** We already checked that knowing $B$ leaves the chance of even unchanged.
   $$P(A\text{ and }B)=\frac12\times\frac23=\frac13.$$

Faces 2 and 4 meet both conditions, confirming the answer is two of six faces.

**Problem 1**

For two events $A$ and $B$, with $B$ having nonzero probability, what does $P(A\mid B)$ mean?

- The chance that $A$ and $B$ both happen, out of all outcomes
- The chance of $A$ once you know that $B$ has happened
- The chance of $A$ divided by the chance of $B$
- The chance of $B$ once you know that $A$ has happened

**Problem 2**

In the worked example, why does the estimate of $P(A\mid B)$ divide by 10 rather than by 20?

- Dividing by 20 would count the 7 matching sales twice over.
- 10 is the number of sales above asking, which is the event we want.
- Knowing $B$ leaves only the 10 sales with at least two offers to count from.
- Dividing by the smaller count always gives a conditional probability.

## Key takeaways

- An event is a set of outcomes. Its probability $P(A)$ is between 0 and 1, it can be estimated by the fraction of past cases in the event, and its complement has probability $P(\text{not }A)=1-P(A)$.
- A random variable assigns a number to each outcome. Its distribution gives the chance that the number meets a condition. When there are finitely many values, a table lists their probabilities, which add to 1.
- For finitely many possible values, the expected value is $E[X]=x_1\,P(X=x_1)+x_2\,P(X=x_2)+\dots$. An average of many tries tends toward $E[X]$ when the chances stay the same and the results don't affect one another.
- When $P(B)>0$, the chance of $A$ given $B$ is $P(A\mid B)=P(A\text{ and }B)/P(B)$. Events are independent when the chance of both happening equals $P(A)P(B)$.

**Next:** The perceptron, a model that answers yes-or-no questions, such as whether a house will sell above asking.

---

# What a learner starting Probability basics (probability-basics) has been taught

## Required topics (hard prerequisites, direct or through a chain), prerequisites first

## Notation and ideas already taught

## Soft links (helpful background, NOT guaranteed; anything only taught here counts as untaught)

## Not yet taught at this point
- Python's random.seed (introduced by q-learning)
- ℝⁿ notation (introduced by vectors)
- Σ summation (introduced by vectors, supervised-learning)
- transpose ⊤ / .T (introduced by matrices)
- matrix notation (introduced by matrices)
- ones vector 𝟏 (introduced by linear-regression)
- determinant notation (introduced by determinants)
- quadratic discriminant (introduced by eigen-svd)
- limit notation (introduced by derivatives)
- e powers (introduced by derivatives, gaussian-distribution)
- ln (introduced by derivatives)
- ∂ partial derivative (introduced by partial-derivatives)
- ∇ gradient (introduced by gradients)
- ∘ composition (introduced by chain-rule)
- argmin (introduced by supervised-learning)
- MSE (introduced by supervised-learning, loss-functions, maximum-likelihood)
- MAE (introduced by loss-functions)
- learning rate η (introduced by gradient-descent, q-learning)
- φ activation (introduced by perceptron)
- hyperplane (introduced by perceptron)
- sigmoid σ (introduced by activation-functions, logistic-regression)
- ReLU (introduced by activation-functions)
- σ (sigmoid or standard deviation) (introduced by activation-functions, logistic-regression, gaussian-distribution, maximum-likelihood)
- ⊙ elementwise product (introduced by backpropagation)
- 𝟙[·] indicator (introduced by backpropagation)
- hyperparameter (introduced by train-test-split)
- overfitting (introduced by overfitting)
- regularisation (introduced by regularization)
- softmax (introduced by classification-softmax)
- cross-entropy (introduced by logistic-regression, information-theory)
- CNN / convolution (introduced by convolutions)
- one-hot vector $u_i$ (introduced by embeddings)
- one-hot token matrix $U$ (introduced by embeddings)
- cosine similarity (introduced by dot-product)
- scalar projection (introduced by dot-product)
- normal curve (introduced by descriptive-statistics)
- exact confidence interval (introduced by descriptive-statistics)
- low-rank approximation (introduced by eigen-svd)
- permutation equivariance (introduced by positional-encoding)
- positional representations / encoding (introduced by positional-encoding)
- causal mask (introduced by causal-masking)
- causal mask value $m_{tj}$ (introduced by causal-masking)
- expert router (introduced by mixture-of-experts)
- top-k routing (introduced by mixture-of-experts)
- load-balancing loss (introduced by mixture-of-experts)
- supervised fine-tuning (SFT) (introduced by sft)
- chat template (introduced by sft)
- response-only loss masking (introduced by sft)
- LoRA rank $r$ (introduced by lora)
- LoRA weight change $\Delta W=BA$ (introduced by lora)
- LoRA adapter (introduced by lora)
- Markov property (introduced by mdp)
- experience replay / replay buffer (introduced by deep-q-learning)
- target network θ⁻ (introduced by deep-q-learning)
- sim-to-real gap (introduced by simulation-for-rl)
- observation (reinforcement learning) (introduced by simulation-for-rl)
- domain randomisation (introduced by simulation-for-rl)
- PPO clipped objective $L^{\text{CLIP}}$ (introduced by ppo)
- PPO clip range (introduced by ppo)
- estimated advantage $\hat A$ (introduced by ppo)
- policy probability $\pi(a\mid s)$ (introduced by policies-returns)
- return $G_t$ (introduced by policies-returns)
- Log product, quotient and reciprocal rules (introduced by derivatives)
- Change of log base (introduced by derivatives)
- df/dx notation (introduced by derivatives)
- Solve f'(x)=0 for a top or bottom (introduced by derivatives)
- Zero gradient at a minimum or maximum (introduced by gradients)
- Determinant from pivots and row swaps (introduced by determinants)
- Row operations (row addition, row swap) (introduced by determinants, inverses-linear-systems)
- Pivot (introduced by determinants, rank-span)
- A(x+y)=Ax+Ay (introduced by rank-span)
- Matrix shape notation R^{m×n} (introduced by matrices)
- Natural log and exponential inverses (introduced by derivatives)
- Batch MSE weight gradient (introduced by gradient-descent)
- Prediction residual vector (introduced by gradient-descent)
- Slope of a shifted square (introduced by gradient-descent)
- Per-class recall (introduced by evaluation-metrics)
- Flat activation gives no weight update (introduced by activation-functions)
- Rounding error with tiny finite-difference nudges (introduced by backpropagation)
- Independent weight draws (introduced by weight-init-normalization)
- Cross terms cancel on average (introduced by weight-init-normalization)
- Subtract learning rate times slope (introduced by gradient-descent)
- Neural-network unit (introduced by perceptron, mlp-forward-pass, regularization)
- Rescale the kept output during dropout (introduced by regularization)
- Saved training checkpoint (introduced by overfitting, pretraining)
- PyTorch optimizer reset and update (introduced by pytorch-basics)
- PyTorch loss.backward() (introduced by autodiff, pytorch-basics)
- PyTorch training and evaluation mode (introduced by pytorch-basics)
- PyTorch torch.no_grad() (introduced by pytorch-basics)
- Training label (introduced by supervised-learning, autoencoders)
- BPE replacements that share a token (introduced by tokenization)
- Reshaping and transposing array axes (introduced by images-as-tensors, multi-head-attention)
- Multiply an arriving loss slope by the local derivative (introduced by backpropagation)
- Learned gain and shift in LayerNorm (introduced by weight-init-normalization)
- Subtract the row maximum before softmax (introduced by transformer-block)
- Weight tying between embeddings and output scores (introduced by transformer-block)
- Shifted targets for next-token prediction (introduced by causal-masking)
- Token prefix (introduced by autoregressive-lm)
- Uniform draws over next-token probability intervals (introduced by autoregressive-lm)
- Greedy decoding ties go to the lowest vocabulary ID (introduced by autoregressive-lm)
- Held-out test text (introduced by pretraining)
- Standard error of a success rate (introduced by descriptive-statistics)
- GPU threads and thread groups (introduced by fast-attention)
- Endless geometric series sum (introduced by policies-returns)
- Policy log-derivative trick (introduced by policy-gradients)
- the chain rule (introduced by chain-rule)
- backpropagation (introduced by backpropagation)
- dropout (introduced by regularization)
- LayerNorm (introduced by weight-init-normalization)
- KV cache (introduced by kv-cache)
- variance (introduced by descriptive-statistics, ppo, transformer-block)
- standard error (introduced by descriptive-statistics)
- augmented matrix [A|b] (introduced by inverses-linear-systems)
- back-substitution (introduced by inverses-linear-systems)
- GRPO (introduced by rl-verifiable-rewards)
- group-relative advantage (introduced by rl-verifiable-rewards)
- reward over-optimisation (introduced by reward-hacking)
- sycophancy (introduced by reward-hacking)
- reward model ensemble (introduced by reward-hacking)
- Goodhart's law (introduced by reward-hacking)
- proxy reward (introduced by reward-hacking)
- best-of-n sampling (introduced by reward-hacking)
- stronger judge (introduced by reward-hacking)
