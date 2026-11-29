# Mean, variance and confidence intervals

## Recap

- **Probability basics:** The expected value is the long-run average. The fraction of trials that succeed estimates their chance of success. Independent trials do not change one another's chances.

### What are the mean, variance and confidence intervals?

The mean gives the average, and variance measures how spread out the results are. Over endless trials, the average we'd get is the **long-run average**, or expected value. The fraction that would succeed is the **long-run success chance**.

A **confidence interval** is a range we calculate from our results to estimate a value such as the long-run success chance. If we repeat the experiment many times, about 95% of the intervals from a good 95% method capture that value.

A team writes checks for programming tasks. Its code assistant passes on 9 of 10 tasks after an update, up from 7 of 10. Could that be luck? We'll start with average response time because a success rate is also an average.

## 1. Find the average and spread

**In short**

- The mean is the sum of the results divided by their count.
- To estimate spread, sample variance adds squared distances from the mean and divides by one less than the count.
- The square root of variance is the standard deviation, which measures spread in the original units.

### Average response time

A **sample** is the collection of results we record. The **sample mean** is their sum divided by their count. It estimates the long-run average. We write the mean as $\bar x$, read "x bar". The **sample size**, $n$, is the number of observations, labelled $x_1$ through $x_n$.

$$\bar x=\frac{x_1+\cdots+x_n}{n}.$$

Our code assistant takes 2, 4 and 6 seconds to answer three tasks, so the mean is 4 seconds. If all three took 4 seconds, the mean would stay the same. We need a second number to tell the two sets of times apart.

### Distances from the average

A **deviation** is an observation minus the mean. A time below the mean gives a negative deviation, and a time above it gives a positive one.
$$\begin{aligned}2-4&=-2 &&\text{first task}\\4-4&=0 &&\text{second task}\\6-4&=2 &&\text{third task}\end{aligned}$$
All three deviations are in seconds.

Response times 2, 4 and 6 seconds on a number line. Their mean is 4. Deviations are minus 2, 0 and plus 2 seconds.

Deviations from the sample mean always sum to zero: subtracting the mean once per result takes away exactly the total of the results. Squaring keeps distances on both sides in the sum. **Sample variance**, written $s^2$, estimates spread by dividing that sum of squares by one less than the sample size.

$$s^2=\frac{(x_1-\bar x)^2+\cdots+(x_n-\bar x)^2}{n-1}.$$

For independent trials under unchanged conditions, dividing by one less corrects for using the sample's own mean. The sample mean is the centre that makes the sum of squared distances smallest. Dividing by the full count would therefore underestimate the variance on average. We need at least two results for $n-1$ to be positive.

### Spread in the original units

The **sample standard deviation**, $s$, is the square root of the sample variance. Squaring the deviations gave us seconds squared. The square root brings us back to seconds.

$$s=\sqrt{s^2}.$$

If every task took 4 seconds, each deviation would be zero, so the standard deviation would also be zero.

**Worked example**

Let's summarise the three response times.

1. **Find the average.** We add all three times and divide by three because each task counts equally.
   $$\bar x=\frac{2+4+6}{3}=4\text{ seconds}.$$

2. **Square the distances.** We square before adding so the negative and positive deviations don't cancel.
   $$(-2)^2+0^2+2^2=8\text{ seconds}^2.$$

3. **Estimate the variance.** We divide by two because we estimated the mean from these three times.
   $$s^2=\frac{8}{3-1}=4\text{ seconds}^2.$$

4. **Find the standard deviation.** We take the square root so our measure of spread is in seconds again.
   $$s=\sqrt{4}=2\text{ seconds}.$$

Our average is 4 seconds, and individual times have a standard deviation of 2 seconds.

**Problem 1**

What does the sample standard deviation describe?

- The spread of individual observations around their mean.
- The chance that the next observation equals the mean.
- The sum of all observations before taking their average.

**Problem 2**

In the worked example with times 2, 4 and 6 seconds, why do we square the deviations before adding them?

- To keep the variance in seconds rather than squared seconds.
- To make the average time larger than every recorded time.
- To stop negative and positive distances from cancelling out.

## 2. How sure is an average?

**In short**

- The standard error measures how much the average varies when we repeat an experiment with the same number of trials.
- Averaging more independent trials reduces that spread under the same conditions.
- When the averages form a bell shape, two standard errors either way give an approximate 95% confidence interval.

### Repeating the experiment

The **standard error**, or **SE**, is the standard deviation of the estimates we'd get by repeating an experiment with the same sample size. We time the code assistant on 100 independently chosen programming tasks. The mean is 4 seconds and the sample standard deviation is 2 seconds. How much might a fresh average vary?

To see what sample size does, compare five runs of 25 tasks with five runs of 100 under the same conditions. Each dot shows one run's average. If two averages are both 3.6 seconds, both dots go at 3.6, one above the other.

Two rows of example averages on the same time axis. The individual times have a standard deviation of 2 seconds in both settings. The five averages for 25 tasks are 3.6, 3.6, 4, 4.4 and 4.4 seconds. The two 3.6 dots sit one above the other at 3.6. The averages for 100 tasks are 3.8, 3.8, 4, 4.2 and 4.2 seconds. The standard deviations of these two rows are 0.4 and 0.2 seconds.

### More trials reduce uncertainty

For independent trials under unchanged conditions, the variance of the total grows by a factor of $n$. Dividing the total by $n$ divides every deviation by $n$, so it divides the variance by $n^2$. The variance of the mean is therefore one $n$th of the variance of a single trial.

Taking the square root gives the standard error of the mean, written $\mathrm{SE}(\bar x)$. It's the spread of a single trial divided by $\sqrt n$. We estimate that individual spread with the sample standard deviation $s$.

$$\mathrm{SE}(\bar x)\approx\frac{s}{\sqrt n}.$$

Going from 25 tasks to 100 doubles $\sqrt n$, so the standard error halves if individual times have the same spread.

### A range for the long-run average

As samples grow, their averages tend to form a symmetric **bell shape** around the long-run average. Rare, very slow answers can make it take more trials, so there's no fixed cutoff. A **normal curve** models that bell. The area over a range gives the fraction of averages in it. Its middle 95% extends 1.96 standard errors either way. We'll round that to 2.

A bell shape for averages across repeated experiments. The shaded middle extends two standard errors either side of the long-run average and contains about 95 percent of averages when the approximation works well.

We build an **approximate 95% confidence interval** around our estimate:

$$\text{estimate}\;\pm\;2\times\mathrm{SE}.$$

The sign $\pm$ means subtract and add to get the endpoints. If individual times follow a normal curve, a **t interval** accounts for having to estimate their spread. It uses a larger multiplier for smaller samples.

Each line below is one experiment's interval. It captures the long-run average if it crosses the dashed line at 4 seconds. We usually don't know where that line is. The 95% describes how often the method captures it over many repeats.

Five illustrative intervals for average response time, each extending 0.4 seconds from its estimate. Estimates 3.7, 3.9, 4.1 and 4.3 give intervals containing the long-run average of 4. The estimate 4.5 gives 4.1 to 4.9 and misses 4. Over very many suitable experiments about 1 in 20 would miss, not 1 in 5.

**Worked example**

Let's find a range for the long-run average from our 100 timed tasks.

1. **Find the standard error.** Because we average 100 times, we divide their spread by $\sqrt{100}$.
   $$\mathrm{SE}(\bar x)\approx\frac{2}{\sqrt{100}}=0.2\text{ seconds}.$$

2. **Find the interval.** We extend our estimate by two standard errors each way for an approximate 95% range.
   $$\begin{aligned}2(0.2)&=0.4 &&\text{margin in seconds}\\4-0.4&=3.6 &&\text{lower endpoint}\\4+0.4&=4.4 &&\text{upper endpoint}\end{aligned}$$

We estimated the long-run average, so this isn't a limit on individual response times.

**Problem 1**

What does the standard error of a sample mean measure?

- How much the estimated mean varies across repeated experiments.
- How spread out individual observations are within one experiment.
- How far every observation must lie from the long-run average.

**Problem 2**

In the worked example, why is the standard error of average response time 0.2 seconds rather than the standard deviation of 2 seconds?

- Averaging 100 times divides every individual response time by 10.
- Averaging 100 independent times reduces the uncertainty by a factor of 10.
- Averaging makes all later response times stay within 0.2 seconds of the mean.

## 3. How sure is a success rate?

**In short**

- A success rate is the average when successes count as one and failures as zero.
- Its standard error measures how much that rate varies between experiments.
- With enough successes and failures in independent trials, two standard errors either side give a range for the long-run success chance.

### Count each success as 1

The observed **success rate** is the fraction of trials that succeed. We write $p$ for the long-run success chance and $\hat p$ for our estimate of it, read "p hat". The hat marks an estimate.

The assistant passed the checks on 80 of our 100 timed tasks, so $\hat p=80/100$. If we record a 1 for each success and a 0 for each failure, the mean of those numbers is $\hat p$. We can use the standard error of a mean.

### Where the spread comes from

To get the spread of the zeros and ones, measure how far each is from the mean. A 1 sits $1-\hat p$ above it, and a 0 sits $\hat p$ below it. The squared distances are weighted by how often they occur: $80/100=\hat p$ for successes and $20/100=1-\hat p$ for failures.

Each weighted term has a factor of $\hat p$ and a factor of $1-\hat p$. Take one of each outside the brackets.

$$\begin{aligned}\hat p(1-\hat p)^2+(1-\hat p)\hat p^2&=\hat p(1-\hat p)\big[(1-\hat p)+\hat p\big]\\&=\hat p(1-\hat p).\end{aligned}$$

We just divided the sum of squares by the full count through the fractions. With 100 tasks, using 99 as in step 1 would increase the standard deviation by about half a percent. We use the simpler approximation for large samples. Taking the square root gives the spread of individual outcomes. Dividing that spread by $\sqrt n$, where $n$ counts all tasks, gives the estimated standard error of $\hat p$.

$$\mathrm{SE}(\hat p)\approx\sqrt{\frac{\hat p(1-\hat p)}{n}}.$$

### When to trust the range

A common **rule of thumb** is to require at least 10 successes and 10 failures before using the bell approximation. Ten is a rough cutoff to screen for rare outcomes. If almost every task succeeds, a repeat has little room to score higher and much more room to score lower. Collect more trials or use an **exact interval** from statistics software, which uses the probabilities of the possible success counts.

Sample independent tasks from the conditions where we want to use the assistant. For example, picking one random difficulty level for a whole batch could make all its tasks easy together. Independent repeats of a single task still only tell us about that task.

**Worked example**

Let's use our 80 successes and 20 failures to estimate the long-run success chance.

1. **Find the observed rate.** We average the ones and zeros, so the sum counts successes.
   $$\hat p=\frac{80}{100}=0.8.$$

2. **Find the standard error.** Because the rate averages zeros and ones, we use their spread.
   $$\mathrm{SE}(\hat p)\approx\sqrt{\frac{0.8(0.2)}{100}}=0.04.$$

3. **Build the interval.** Both counts pass our rule of thumb, so we extend the rate by two standard errors.
   $$\begin{aligned}2(0.04)&=0.08 &&\text{margin}\\0.8-0.08&=0.72 &&\text{lower endpoint}\\0.8+0.08&=0.88 &&\text{upper endpoint}\end{aligned}$$

The range is 72% to 88%. We call the difference between two percentages **percentage points**: going from 80% to 88% is an increase of 8 percentage points.

**Problem 1**

Why can we treat a success rate as an average?

- Coding success as 1 and failure as 0 makes their mean the successful fraction.
- Coding success as 1 and failure as 0 makes every trial equal to the rate.
- Coding success as 1 and failure as 0 removes all uncertainty from the rate.

**Problem 2**

A code assistant passes the tests on 80 of 100 tasks. Why does the standard-error estimate for its success rate use the product of the success and failure fractions?

- Multiplying the fractions gives the chance of success and failure on one trial.
- Multiplying the fractions gives the number of unsuccessful trials to discard.
- Weighting the squared distances of ones and zeros simplifies to that product.

## 4. Tell if two success rates differ

**In short**

- Subtracting the original success rate from the updated rate estimates the improvement.
- Both rates are uncertain, so the difference needs a range that combines their standard errors.
- If the tests are independent and each has enough successes and failures, a range that excludes zero supports a difference.

### Look at the difference in rates

To check whether the update helped, the team that wrote the checks runs a larger test. They independently draw 200 fresh tasks for each version from the kinds of tasks the assistant will face. The original passes 160 and the update passes 180.

Use a small 1 for the original version and a small 2 for the update. Their observed rates are $\hat p_1$ and $\hat p_2$. The estimated improvement $d$ is the updated rate minus the original rate.

$$d=\hat p_2-\hat p_1.$$

A positive difference favours the update, while zero means the observed rates match.

### Combine the two uncertainties

Both estimates vary across repeats. For independent samples, either rate can come in high or low regardless of the other. When we square the error in their difference, the product of the two errors averages to zero, leaving the two squared standard errors. Write $\mathrm{SE}_1$ and $\mathrm{SE}_2$ for the rates' standard errors and $\mathrm{SE}_{\mathrm{diff}}$ for the standard error of the difference.

$$\mathrm{SE}_{\mathrm{diff}}=\sqrt{\mathrm{SE}_1^2+\mathrm{SE}_2^2}.$$

Extend the difference by two combined standard errors to get an approximate interval.

$$d\pm2\mathrm{SE}_{\mathrm{diff}}.$$

With independent samples, comparable conditions and enough successes and failures for both versions, an interval above zero supports improvement, and one below zero supports a drop. If it includes zero, no change is still plausible.

### Large and small experiments

The number line shows updated minus original success chance, from worse on the left to better on the right. The dashed line marks no change. Compare the interval for the larger test with the rough range from the opening test, where 7 and 9 tasks passed out of 10.

The dashed line at zero marks no change in success chance. With 160 of 200 versus 180 of 200 successes, the interval lies to the right of zero, from about 0.03 to 0.17. With 7 of 10 versus 9 of 10, the rough range goes from minus 0.15 to 0.55 and crosses zero. The small test has fewer than 10 failures per version, so this range is unreliable.

### Limits of the comparison

If both versions answer the same tasks, their rates can rise together when the tasks are easy. Subtract the original outcome from the updated outcome task by task. For independent tasks, use the standard error of a mean on those differences.

Be careful about comparing separate intervals by eye. Suppose another test has 140 successes out of 200 before the update and 160 out of 200 after. The separate intervals overlap, from about 0.64 to 0.76 and from 0.74 to 0.86. The interval for the difference is about 0.01 to 0.19, which supports improvement.

**Worked example**

Let's compare both experiments using the difference in long-run success chances.

1. **Find the improvement.** We compare the rates by subtracting original from updated.
   $$\begin{aligned}\hat p_1&=160/200=0.80 &&\text{original rate}\\\hat p_2&=180/200=0.90 &&\text{updated rate}\\d&=0.90-0.80=0.10 &&\text{subtract original from updated}\end{aligned}$$

2. **Combine the uncertainties.** Squaring each rate's estimated standard error gives $\hat p(1-\hat p)/n$. Add those two terms and take the square root so we account for uncertainty in both rates.
   $$\mathrm{SE}_{\mathrm{diff}}=\sqrt{\frac{0.8(0.2)}{200}+\frac{0.9(0.1)}{200}}\approx0.035.$$

3. **Check the interval.** The original has 160 successes and 40 failures. The update has 180 successes and 20 failures. Both meet our rule of thumb of at least 10 of each.
   $$\begin{aligned}2\mathrm{SE}_{\mathrm{diff}}&\approx2(0.035)=0.07 &&\text{approximate margin}\\0.10-0.07&=0.03 &&\text{lower endpoint}\\0.10+0.07&=0.17 &&\text{upper endpoint}\end{aligned}$$

4. **Try the smaller test.** The opening test gave 7 and 9 successes. Let's see what happens if we apply the same calculation to those counts.
   $$\begin{aligned}d&=0.9-0.7=0.20 &&\text{difference in observed rates}\\\mathrm{SE}_{\mathrm{diff}}&=\sqrt{\frac{0.7(0.3)}{10}+\frac{0.9(0.1)}{10}}\approx0.173 &&\text{combine both uncertainties}\\2\mathrm{SE}_{\mathrm{diff}}&\approx0.35 &&\text{round the margin}\\0.20-0.35&=-0.15 &&\text{lower endpoint}\\0.20+0.35&=0.55 &&\text{upper endpoint}\end{aligned}$$

The larger test's interval is entirely above zero, so it supports improvement. The smaller test's range crosses zero. It also misses our rule of thumb: the original has just 3 failures, and the update has just 1. We'd need more evidence before judging the update from that test.

**Problem 1**

Two versions were tested independently under comparable conditions. Each had at least 10 successes and 10 failures. The approximate 95% confidence interval for updated minus original success chance is 0.02 to 0.08. What does it support?

- Evidence that the update improves the long-run success chance under the tested conditions.
- Evidence that the updated version's own success chance lies between 0.02 and 0.08.
- Evidence of improvement only if the interval also contains a difference of zero.

**Problem 2**

In separate, independent samples, the original code assistant passes the automated checks on 160 of 200 tasks and the update passes on 180 of 200. Why does the difference in success rates use both standard errors?

- The difference has the same uncertainty as one trial because both trials are binary.
- The original rate is known exactly because it was measured first.
- The difference is uncertain because either independently estimated rate can change.

## Key takeaways

- Mean, variance and standard deviation describe the average and spread of results.
- Standard error is the standard deviation of estimates across repeated samples of the same size. With independent trials under unchanged conditions, we estimate it by $s/\sqrt n$ for a mean or $\sqrt{\hat p(1-\hat p)/n}$ for a success rate.
- About 95% of estimate $\pm2\mathrm{SE}$ intervals contain the long-run average or success chance when the approximation works well.
- A difference interval excluding zero supports a difference when the tests are independent and both meet the rule of thumb of at least 10 successes and 10 failures.

**Next:** Information theory measures how uncertain we are about which outcome will happen.

---

# What a learner starting Mean, variance and confidence intervals (descriptive-statistics) has been taught

## Required topics (hard prerequisites, direct or through a chain), prerequisites first

### Probability basics (probability-basics)
Random variables, distributions, expectation, conditional probability.
- **Measure how likely something is**: An outcome is one possible result, like rolling a five. An event groups outcomes that meet a condition, like rolling at least five. Its probability says how likely it is on a scale from zero to one. Subtracting that probability from one gives the chance that it will not happen.
- **Find chances for offer counts**: A random variable is a rule that gives each outcome a number, such as the number of offers a house gets. If we can list all its possible values, a table can pair each value with its chance. Adding the probabilities of the values we want gives their combined chance.
- **Average the results over many tries**: Over many tries, more likely values appear more often. To find the long-run average, multiply each value by how often it comes up as a fraction of all tries, then add. Using the probabilities for those fractions gives the expected value.
- **Update a chance with new information**: New information rules out some possible outcomes. A conditional probability is the chance of an event after taking that information into account. Events are independent if knowing one happened leaves the other's chance unchanged. When that chance stays the same, the chance of both happening is the product of their chances.

## Notation and ideas already taught
- P(A) event-probability notation (introduced by probability-basics)
- joint probability (introduced by probability-basics)
- P(A and B)=P(A)P(B) (introduced by probability-basics)
- Average weighted by outcome probability (introduced by probability-basics)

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
- GPU threads and thread groups (introduced by fast-attention)
- Endless geometric series sum (introduced by policies-returns)
- Policy log-derivative trick (introduced by policy-gradients)
- the chain rule (introduced by chain-rule)
- backpropagation (introduced by backpropagation)
- dropout (introduced by regularization)
- LayerNorm (introduced by weight-init-normalization)
- KV cache (introduced by kv-cache)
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
