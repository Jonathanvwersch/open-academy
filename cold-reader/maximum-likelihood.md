# Maximum likelihood

## Recap

- **Probability basics:** A probability is a number from 0 to 1 saying how likely an event is. Two events are independent when one happening tells us nothing about whether the other happens.
- **Gaussian distribution:** A Gaussian density $f(x)=\frac{1}{\sigma\sqrt{2\pi}}e^{-(x-\mu)^2/(2\sigma^2)}$ describes how likely readings near $x$ are. Its centre is $\mu$; $\sigma$ measures spread. For a narrow interval centred at $x$, its probability is about $f(x)$ times its width.
- **Derivatives:** A derivative gives slope. At a smooth interior peak, $f'(x)=0$; a positive slope before it and a negative slope after show a peak. The power rule gives $(x^n)'=nx^{n-1}$. For $x>0$, $\ln x$ has slope $1/x$.

### What is maximum likelihood?

Maximum likelihood is a way to choose a model's settings: pick the settings that give the data we saw the highest score. For separate outcomes like heads and tails, that score is the probability of the whole sequence. For exact measurements like times, which can take any value in an interval, the score comes from density curves. We'll see how to combine their heights into one score.

We can use the score to estimate a coin's unknown chance of heads. We'll also see why models that predict numbers often score a miss by squaring the gap between a prediction and a measurement.

## 1. Estimate a coin's chance of heads

**In short**

- A guess's likelihood is the probability it gives the observed flip sequence.
- For independent flips, multiply the chances of the individual outcomes.
- For the sequence heads, heads, tails, the highest score comes from guessing two thirds.

### Three flips of a bent coin

The **likelihood** of a guess is its score for the data we saw. For coin flips, that score is the probability of the exact sequence under that guess.

A bent coin lands heads with an unknown probability $p$. We flip it three times and see heads, heads, tails. A small $p$ makes heads rare, while a $p$ close to 1 makes tails rare. Which guess gives this sequence the highest score?

### The chance of the whole sequence

Separate flips are independent, so we multiply their chances. Write $L(p)$ for the likelihood when the guess is $p$. The first two flips each contribute a factor of $p$, and the last flip contributes $1-p$.

$$L(p)=p\times p\times(1-p)$$

The flips stay fixed as we change the guess. The graph shows how the score changes.

The horizontal axis shows guesses p from 0 to 1. The curve gives the likelihood of heads, heads, tails for each guess. To get its height, multiply p by p, then multiply that result by the chance of tails, one minus p. The blue dots show scores 0.032, 0.125 and 0.081 at p of 0.2, 0.5 and 0.9, respectively. The orange dot marks the highest score, about 0.148, where p is two thirds.

Among the blue dots, the fair-coin guess at $p=0.5$ scores highest. The curve keeps rising past it, so there's a better guess between the dots.

### The best guess

The **maximum likelihood estimate** is the guess with the largest likelihood. The orange dot marks it at $p=2/3$. We'll find it exactly below, then show why the fraction of heads works for other sequences too.

With all heads or all tails, the best guess is at the corresponding end, $p=1$ or $p=0$. With no flips, the empty sequence occurs with certainty under any guess. The product has no factors and equals 1, so all guesses tie and the data give us no reason to pick one.

Be careful with what the score means. The value $L(2/3)\approx0.148$ says we'd see heads, heads, tails about 14.8% of the time if the chance of heads were $2/3$. It gives no probability for the guess itself, and the scores across guesses needn't add up to 1.

**Worked example**

Let's find the top of the likelihood curve exactly, using the fact that the slope is 0 at the top of a smooth hill.

1. **Multiply out the likelihood.** The power rule works one power at a time, so we first write $L$ as a sum of powers of $p$.
   $$L(p)=p^2(1-p)=p^2-p^3$$

2. **Take the derivative.** The power rule turns $p^2$ into $2p$ and $p^3$ into $3p^2$.
   $$\begin{aligned}L'(p)&=2p-3p^2 &&\text{differentiate each power}\\&=p(2-3p) &&\text{factor out }p\end{aligned}$$

3. **Find the candidates for the top.** The highest point is either a flat point inside the range or one of the ends, $p=0$ and $p=1$. The factor $p$ is already zero at the left end. Setting the other factor to zero gives the only interior candidate.
   $$\begin{aligned}2-3p&=0 &&\text{set the other factor to zero}\\3p&=2 &&\text{rearrange}\\p&=\tfrac23 &&\text{divide by three}\end{aligned}$$

4. **Compare the heights.** Each endpoint makes one factor of the likelihood zero. The interior candidate gives a positive score.
   $$L(\tfrac23)=\tfrac23\times\tfrac23\times\tfrac13=\tfrac{4}{27}\approx0.148$$

We've checked every candidate for the highest point on the whole curve, so $2/3$ is the maximum likelihood estimate. Two of the three flips were heads, so it also happens to be the fraction of heads.

**Problem 1**

You flip a bent coin and record the sequence. What does the likelihood of a guessed heads probability $p$ measure?

- The probability of the flips we saw, worked out as if $p$ were the true chance.
- The probability that $p$ is the true chance of heads, given the flips we saw.
- The fraction of the flips that came up heads, whatever the guess is.

**Problem 2**

In the worked example for heads, heads, tails, why do we set the derivative $L'(p)$ to 0?

- The derivative is the probability of a guess, so it must be $0$ for bad guesses.
- A slope of $0$ makes the likelihood itself $0$, which is the best possible score.
- The slope is $0$ at the top of a smooth hill, so the best guess has $L'(p)=0$.

## 2. Add logs to score flips

**In short**

- Multiplying many small probabilities can produce numbers a computer cannot store accurately.
- Taking a logarithm turns the product into a manageable sum without changing the best guess.
- Flipping that sum's sign gives a loss, a score to minimise, with the same best guess.

### Many flips make tiny numbers

The **log-likelihood** is the natural log of the likelihood. It lets us add one log per flip instead of multiplying a long list of probabilities.

Suppose we record a sequence of 100 independent flips with 60 heads and 40 tails. Every head contributes $p$ and every tail contributes $1-p$. We get the same product in any order, so the counts are enough to score the sequence.

$$L(p)=p^{60}(1-p)^{40}$$

At $p=0.6$, this product is only about $5.9\times10^{-30}$. A computer can round a positive product to zero if it falls below the range the computer can store. For example, the product of 2,000 factors of $0.5$ is about $10^{-602}$, too small for the common 64-bit number format.

### Logs turn products into sums

The natural logarithm $\ln x$, or log for short, is the power of $e$ that gives $x$. Powers add when we multiply, as in $e^a\times e^b=e^{a+b}$, so the log of a product is the sum of the logs:

$$\ln(ab)=\ln a+\ln b$$

Sixty factors of $p$ become sixty copies of $\ln p$ added together:

$$\ln L(p)=60\ln p+40\ln(1-p)$$

For the 2,000 factors of $0.5$, the sum of their logs is about $-1386$. Repeating a factor makes the product shrink by multiplication, while the log changes by the same amount each time.

### The same best guess

The log changes the heights but keeps their order. Its slope $1/x$ is positive for $x>0$. As a positive likelihood approaches zero, its log decreases without bound, so we assign a score of $-\infty$ to zero likelihood by convention. Any positive likelihood scores higher. The picture uses our three flips from step 1 to show how the two scores compare.

The upper graph shows the likelihood of heads, heads, tails. It is zero at both ends. The lower graph shows the log-likelihood. It is negative for guesses strictly between zero and one and drops without bound towards either end. An orange dashed line connects the peaks at the same guess, p equal to two thirds. The peak scores are about 0.148 and minus 1.91, respectively.

Both curves peak at $p=2/3$. Choosing settings from data is called training. Training often works by minimising a score called a loss. To use likelihood with that approach, we flip the sign of the log. The **negative log-likelihood**, $-\ln L$, is smallest at the same guess.

A larger log-likelihood still means a better fit, even when both scores are negative. After flipping signs to get a loss, the smaller score wins.

**Worked example**

Let's compare the guesses $p=0.5$ and $p=0.6$ for the 100 flips with 60 heads, without ever forming a tiny product.

1. **Score $p=0.5$.** All 100 factors are $0.5$, so we add 100 copies of $\ln0.5$.
   $$\ln L(0.5)=100\ln0.5\approx-69.31$$

2. **Score $p=0.6$.** We add 60 copies of $\ln0.6$ for the heads and 40 copies of $\ln0.4$ for the tails.
   $$\begin{aligned}\ln L(0.6)&=60\ln0.6+40\ln0.4 &&\text{add one log per flip}\\&\approx-30.65-36.65 &&\text{evaluate each group}\\&=-67.30 &&\text{add the groups}\end{aligned}$$

3. **Find the gap between the scores.** The larger log-likelihood tells us that $p=0.6$ fits better. We'll subtract the scores to work out how many times as probable the sequence is under that guess.
   $$\ln L(0.6)-\ln L(0.5)\approx-67.30-(-69.31)=2.01$$

4. **Recover the ratio.** Multiplying $L(0.5)$ by the ratio $L(0.6)/L(0.5)$ gives $L(0.6)$. Taking logs turns this multiplication into addition, so the gap we found is the log of the ratio. Raise $e$ to that gap to recover the ratio.
   $$\begin{aligned}\ln\frac{L(0.6)}{L(0.5)}&=\ln L(0.6)-\ln L(0.5)\\\frac{L(0.6)}{L(0.5)}&\approx e^{2.01}\approx7.5\end{aligned}$$

The sequence is about 7.5 times as probable at $p=0.6$ as at $p=0.5$. To see why $0.6$ beats every other guess too, let's find where the log-likelihood peaks for any mix of heads and tails.

With $h$ heads out of $n$ independent flips, we add $h$ logs for heads and $n-h$ for tails. On the interior, $0<p<1$, the slope of $\ln(1-p)$ is $-1/(1-p)$ because $1-p$ falls at slope $-1$.

$$\begin{aligned}\ln L(p)&=h\ln p+(n-h)\ln(1-p)\\
\frac{d}{dp}\ln L(p)&=\frac{h}{p}-\frac{n-h}{1-p}\\
&=\frac{h-np}{p(1-p)}\end{aligned}$$

The denominator is positive throughout the interior. The numerator is positive before $p=h/n$ and negative after it, so the score rises to that fraction and falls away. Both ends give likelihood zero for a mix of outcomes. For a sequence of all heads or all tails, the matching end already gives probability 1. So for any nonempty sequence, the fraction of heads wins; here that's $60/100=0.6$.

**Problem 1**

Why does the guess with the largest log-likelihood $\ln L$ also have the largest likelihood $L$?

- For numbers between 0 and 1, $\ln x$ is equal to $x$, so nothing changes.
- $\ln x$ always rises, so a larger likelihood always has a larger log.
- The log flips the order of the heights, so we look for the smallest log.

**Problem 2**

In the worked example with 100 flips, why do we compare log-likelihoods instead of the likelihoods themselves?

- The logs give a different best guess, and that guess is a better one.
- The logs of the likelihoods of all the guesses add up to 1, like probabilities.
- The likelihoods are tiny, around $10^{-30}$, but their logs are ordinary-sized numbers.

## 3. Fit a bell curve's centre to readings

**In short**

- For independent exact readings, multiply the Gaussian heights at the readings to score a centre.
- The log score drops as the total squared distance from the centre to the readings grows.
- The readings' mean minimises the whole sum, so it gives the highest likelihood.

### Response times around one mean

To fit the centre of a Gaussian, we score guesses for its mean $\mu$ while holding its spread fixed. Say we time how long a website takes to answer three requests. We model the times as independent with standard deviation $\sigma=2$ ms, and treat 98, 101 and 104 ms as exact measurements. Which centre fits them best?

### Likelihood from heights

A continuous model assigns probability by area. Any single time has zero width and hence zero area, even though some exact value must occur. For a time recorded as 98 ms after rounding, we'd use the area between 97.5 and 98.5 ms. That interval is called a bin. For a narrow bin, the height at 98 ms multiplied by the bin width approximates its area.

Independence lets us multiply the three interval probabilities. With narrow intervals of fixed width, the same width factors appear for every guess, leaving the product of heights to compare. For exact readings this product is the likelihood, also called the joint density of the readings. Write $f_\mu(x)$ for the density at time $x$ when we guess centre $\mu$.

$$L(\mu)=f_\mu(98)f_\mu(101)f_\mu(104)$$

Black dots mark the response times of 98, 101 and 104 milliseconds on the horizontal axis. Look directly above each dot to find the heights of the two bells at that reading. The solid orange bell is centred at 101 and the dashed blue bell at 99. Both have standard deviation 2 milliseconds. The blue bell is higher at 98, but low at 104. Multiplying the three heights gives about 0.00084 for orange and 0.00019 for blue, so orange scores about 4.5 times as high.

The orange bell at 101 scores about 4.5 times as high as the blue bell at 99. If the curve is nearly flat across each bin, that ratio also approximates how many times as probable the three rounded readings are together. Density heights measure how concentrated probability is. A narrow bell can have height above 1, so a product of density heights can exceed 1 and have a positive log.

### Taking logs gives squared distances

The log splits the Gaussian formula into two terms. The scaling factor $1/(\sigma\sqrt{2\pi})$ stays fixed, so write $c$ for its log. In the second term the log undoes the exponential.
$$\begin{aligned}\ln f_\mu(x)&=\ln\frac1{\sigma\sqrt{2\pi}}+\ln e^{-(x-\mu)^2/(2\sigma^2)}\\&=c-\frac{(x-\mu)^2}{2\sigma^2}\end{aligned}$$
Each of the three log heights contributes one $c$ and one squared distance divided by $2\sigma^2$. Call the sum of the squared distances $S(\mu)$ so we can track the part that changes with $\mu$.
$$\begin{aligned}S(\mu)&=(98-\mu)^2+(101-\mu)^2+(104-\mu)^2 &&\text{sum squared distances}\\\ln L(\mu)&=3c-\frac{S(\mu)}{2\sigma^2} &&\text{add the three logs}\\&=3c-\frac{S(\mu)}8 &&\text{use }\sigma=2\end{aligned}$$

Moving the centre closer to one reading can take it farther from another. A smaller total $S(\mu)$ gives a higher score, so we look for the centre that makes the whole sum smallest.

**Worked example**

Let's find the centre $\mu$ that makes the sum of squared distances $S(\mu)$ as small as possible.

1. **Expand one square.** Multiplying out writes each square as powers of $\mu$, ready for the power rule. Here $x$ is any one reading.
   $$(x-\mu)^2=x^2-2x\mu+\mu^2$$

2. **Differentiate in $\mu$.** Write $\frac d{d\mu}$ for "differentiate in $\mu$". The reading $x$ is fixed, so $x^2$ has slope 0, $-2x\mu$ has slope $-2x$ and $\mu^2$ has slope $2\mu$. Adding the slopes for the three readings gives
   $$\begin{aligned}\frac{d}{d\mu}(x-\mu)^2&=2\mu-2x &&\text{differentiate the expanded square}\\S'(\mu)&=(2\mu-196)+(2\mu-202)+(2\mu-208) &&\text{add the three slopes}\\&=6\mu-606 &&\text{collect terms}\end{aligned}$$

3. **Set the slope to 0.** The slope $6\mu-606$ is negative for $\mu$ below 101 and positive above it, so $S$ falls until $\mu=101$ and rises after. Its only flat point is the bottom.
   $$\begin{aligned}6\mu-606&=0 &&\text{set the slope to zero}\\6\mu&=606 &&\text{add }606\\\mu&=101 &&\text{divide by six}\end{aligned}$$

4. **Write the result as an average.** Each reading contributed twice its value to 606 and a 2 to 6. Cancel the twos and we have the sum of the readings divided by their count.
   $$\mu=\frac{98+101+104}{3}=101$$

The same steps work as long as we have at least one reading: for independent exact Gaussian readings at a fixed spread, their mean gives the highest likelihood. If we used a larger shared $\sigma$, equal changes in $S$ would make smaller changes in the log score because we divide by a larger number. The peak would stay at the mean.

The mean of these three times gives the best fit to these three times. If we time three new requests, a different centre may fit the new readings better.

**Problem 1**

Independent readings follow a Gaussian model with fixed standard deviation $\sigma$ and unknown mean $\mu$. Which value of $\mu$ has the highest likelihood?

- The one with the largest sum of squared distances, since it is part of $\ln L$.
- Any of them, because the readings are fixed and so the likelihood cannot change.
- The one with the smallest sum of squared distances to the readings, their mean.

**Problem 2**

In the worked example for the readings 98, 101 and 104 ms, why do we expand $(x-\mu)^2$ before differentiating?

- Expanding changes the value of the sum, which moves its lowest point to the mean.
- It writes the square as powers of $\mu$, so the power rule applies to each term.
- Expanding removes the readings, so the answer no longer depends on the data.

## 4. Score predictions by squared misses

**In short**

- A prediction error is the measured value minus the prediction.
- Mean squared error is the average of those errors after squaring each one.
- With independent, zero-mean Gaussian errors of one fixed spread, the lowest mean squared error gives the highest likelihood.

### From one centre to many predictions

The **mean squared error** (MSE) is the average of the squared prediction errors. Each error is the measured value minus the prediction.

Let's predict each website response time from its file size and how busy the server is. A rule can give each factor an adjustable weight and add a fixed time. We fit those settings across all requests, whose actual times can still vary.

We treat 4, 6, 9 and 7 ms as exact readings. For request 1, $y_1$ is the measurement and $\hat y_1$ (read "y-hat one") its prediction. Use $i$ for any request number. We model each possible time with a bell centred at $\hat y_i$. The random gaps are called Gaussian noise: they follow independent bells centred at zero with a common fixed spread $\sigma$.

### The same steps with new centres

As before, $c$ is the log of the Gaussian scaling factor $1/(\sigma\sqrt{2\pi})$. Each log height subtracts the squared error divided by $2\sigma^2$ from $c$. Let $E$ be the sum of squared errors for the $n$ requests.
$$\begin{aligned}E&=(y_1-\hat y_1)^2+\dots+(y_n-\hat y_n)^2 &&\text{sum squared errors}\\\ln L&=nc-\frac{E}{2\sigma^2} &&\text{add the log heights}\\\text{MSE}&=E/n &&\text{divide by the count}\end{aligned}$$
Dividing by $n$ gives the average squared error per request and leaves the ranking unchanged on the same data. With a common fixed spread, the smallest MSE gives the highest likelihood. If known spreads differ, divide each squared error by twice its own variance. A miss costs more under a narrower bell.

One set of settings, model A, predicts 3, 7, 7 and 7 ms. Squaring gives the third request the biggest share of the sum.
$$\begin{aligned}(4-3,6-7,9-7,7-7)&=(1,-1,2,0) &&\text{subtract predictions}\\E_A&=1^2+(-1)^2+2^2+0^2=6 &&\text{sum squared errors}\\\text{MSE}_A&=6/4=1.5 &&\text{average, in squared milliseconds}\end{aligned}$$

The four requests are arranged left to right, and height shows time in milliseconds. For each request, a black dot marks the measured time and an orange ring marks the prediction from model A. The red dashed segments show the gaps. Observed minus predicted gives 1, minus 1, 2 and 0 milliseconds. Squaring gives 1, 1, 4 and 0, so the third request contributes 4 of the total 6 squared milliseconds.

### When squared error misleads

Large misses land low on the bell: their log penalty grows with the square of the gap. If a request takes 50 ms instead of the predicted 7 ms, its squared error is $43^2=1849$.
That delay can dominate the score. Refitting to shrink its error can worsen other predictions. For yes-or-no data, even if we record outcomes as 1 or 0, predict a probability of yes and use the negative log of the observed outcome's probability as the loss.

**Worked example**

Model A has MSE 1.5. A second set of settings, model B, predicts 6, 8, 9 and 5 ms for the same four readings. Let's compare likelihoods with $\sigma=1$ ms to keep the arithmetic simple. Any common fixed spread gives the same winner, though it changes the score gap.

1. **Find B's errors.** We subtract each of B's predictions from its measured reading.
   $$\begin{aligned}4-6&=-2 &&\text{first reading}\\6-8&=-2 &&\text{second reading}\\9-9&=0 &&\text{third reading}\\7-5&=2 &&\text{fourth reading}\end{aligned}$$

2. **Find B's MSE.** We square the errors, add them and divide by 4.
   $$\text{MSE}_B=\frac{4+4+0+4}{4}=3$$

3. **Score both models.** With $n=4$ and $2\sigma^2=2$, each log-likelihood is $4c-E/2$. A's squared errors add to 6 and B's to 12.
   $$\begin{aligned}\ln L_A&=4c-6/2=4c-3 &&\text{use A's squared-error sum}\\\ln L_B&=4c-12/2=4c-6 &&\text{use B's squared-error sum}\end{aligned}$$

4. **Find how far ahead A is.** A has the higher log score. To find how many times as high its likelihood is, we'll first subtract the log scores. Both include $4c$, so that term cancels.
   $$(4c-3)-(4c-6)=3$$

Undoing the log, model A's product of heights is about $e^3\approx20$ times model B's. So the model with the lower MSE is also the one with the higher likelihood.

**Problem 1**

When do higher likelihood and lower mean squared error rank all candidate models in the same order, regardless of their predictions on the same observations?

- When errors are independent, zero-mean Gaussian draws with one fixed spread.
- When one model predicts every reading exactly, so all its errors vanish.
- When the model predicts any kind of outcome, including yes-or-no outcomes.

**Problem 2**

In the worked example comparing models A and B, why can we ignore the $4c$ term?

- The number $c$ is always $0$, so the term $4c$ adds nothing.
- Both models have 4 readings and the same $\sigma$, so $4c$ is equal and cancels.
- The term $4c$ is tiny compared with the squared errors, so it hardly matters.

## Key takeaways

- Likelihood scores each set of model settings on the same observations. For coin flips it is the chance of the sequence. For independent exact measurements it is the product of the density heights. Maximum likelihood picks the settings with the highest score.
- Logs turn the product over independent readings into a sum, $\ln(ab)=\ln a+\ln b$, without moving the best guess. We often minimise the negative log-likelihood $-\ln L$ instead.
- For independent Gaussian readings with fixed spread, divide the sum of squared distances by $2\sigma^2$ and subtract the result from a constant to get the log-likelihood. The readings' mean makes that sum smallest.
- With independent, zero-mean Gaussian errors of one fixed spread, the settings with the lowest mean squared error also give the highest likelihood. For rounded readings, use the probabilities of the recorded intervals.

**Next:** Later in the course you'll see how a language model scores a whole text. At each position it gives the word that actually follows a probability based on the earlier words. Multiplying those chances scores the whole text, and maximum likelihood fits the model to raise that score on the texts it learns from.

---

# What a learner starting Maximum likelihood (maximum-likelihood) has been taught

## Required topics (hard prerequisites, direct or through a chain), prerequisites first

### Derivatives (derivatives)
Derivative as local slope / rate of change; basic rules.
- **Find the slope at one point**: Comparing two positions tells us the average speed between them. Shortening the time between them brings that average closer to the speed right now. The derivative gives that instant's speed, which is the slope at one point on the graph.
- **Find slopes of powers and sums**: To find the slope of a power of x, bring the power down in front and lower the power by one. A number multiplying a term stays, while a number added on its own contributes no slope. These rules let us find a sum's slope one term at a time. Smooth interior tops and bottoms have zero slope.
- **Find slopes of exponentials and logarithms**: An exponential puts the input in the power of a fixed number. One special exponential has a slope equal to its height. Its reverse is the natural logarithm, whose slope is one divided by its input. Logarithms turn products into sums and let us change the base.
- **Find slopes of products and fractions**: When two changing quantities are multiplied, either one's change affects the result. The product rule adds those two effects to find the slope. Rearranging that rule gives a similar rule for the slope of a fraction.

### Probability basics (probability-basics)
Random variables, distributions, expectation, conditional probability.
- **Measure how likely something is**: An outcome is one possible result, like rolling a five. An event groups outcomes that meet a condition, like rolling at least five. Its probability says how likely it is on a scale from zero to one. Subtracting that probability from one gives the chance that it will not happen.
- **Find chances for offer counts**: A random variable is a rule that gives each outcome a number, such as the number of offers a house gets. If we can list all its possible values, a table can pair each value with its chance. Adding the probabilities of the values we want gives their combined chance.
- **Average the results over many tries**: Over many tries, more likely values appear more often. To find the long-run average, multiply each value by how often it comes up as a fraction of all tries, then add. Using the probabilities for those fractions gives the expected value.
- **Update a chance with new information**: New information rules out some possible outcomes. A conditional probability is the chance of an event after taking that information into account. Events are independent if knowing one happened leaves the other's chance unchanged. When that chance stays the same, the chance of both happening is the product of their chances.

### Mean, variance and confidence intervals (descriptive-statistics)
Mean, variance, standard deviation, standard error and confidence intervals for averages and success rates.
- **Find the average and spread**: The mean is the sum of the results divided by their count. To estimate spread, sample variance adds squared distances from the mean and divides by one less than the count. The square root of variance is the standard deviation, which measures spread in the original units.
- **How sure is an average?**: The standard error measures how much the average varies when we repeat an experiment with the same number of trials. Averaging more independent trials reduces that spread under the same conditions. When the averages form a bell shape, two standard errors either way give an approximate 95% confidence interval.
- **How sure is a success rate?**: A success rate is the average when successes count as one and failures as zero. Its standard error measures how much that rate varies between experiments. With enough successes and failures in independent trials, two standard errors either side give a range for the long-run success chance.
- **Tell if two success rates differ**: Subtracting the original success rate from the updated rate estimates the improvement. Both rates are uncertain, so the difference needs a range that combines their standard errors. If the tests are independent and each has enough successes and failures, a range that excludes zero supports a difference.

### Gaussian distribution (gaussian-distribution)
Mean, variance, the normal density and why it is everywhere.
- **Find the centre and spread**: The mean is the average and gives the centre of the readings. Variance averages squared distances from the mean across a whole distribution. The square root of variance is the standard deviation, which puts spread back in the original units. The mean and standard deviation fix a Gaussian's centre and shape.
- **Read chances from a bell**: A smooth curve describes chances for measurements along a number line. The area under the curve over an interval gives the chance of landing there. For a Gaussian, about two thirds of readings fall within one standard deviation of the mean.
- **Find the height at any reading**: We measure each reading's distance from the centre in standard deviations. Squaring that distance makes the formula give matching heights on either side. Scaling those heights to keep total area at one gives the Gaussian density formula.
- **Add dice rolls and delays**: More pairs of dice rolls give a middle total like seven than an extreme like two. Adding many independent effects can give a bell-shaped distribution. Check the model against real readings, especially for unusually large values.

## Notation and ideas already taught
- limit notation (introduced by derivatives)
- e powers (introduced by derivatives, gaussian-distribution)
- ln (introduced by derivatives)
- σ (sigmoid or standard deviation) (introduced by gaussian-distribution)
- P(A) event-probability notation (introduced by probability-basics)
- normal curve (introduced by descriptive-statistics)
- exact confidence interval (introduced by descriptive-statistics)
- joint probability (introduced by probability-basics)
- Log product, quotient and reciprocal rules (introduced by derivatives)
- Change of log base (introduced by derivatives)
- df/dx notation (introduced by derivatives)
- Solve f'(x)=0 for a top or bottom (introduced by derivatives)
- P(A and B)=P(A)P(B) (introduced by probability-basics)
- Natural log and exponential inverses (introduced by derivatives)
- Average weighted by outcome probability (introduced by probability-basics)
- Standard error of a success rate (introduced by descriptive-statistics)
- variance (introduced by descriptive-statistics)
- standard error (introduced by descriptive-statistics)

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
- ∂ partial derivative (introduced by partial-derivatives)
- ∇ gradient (introduced by gradients)
- ∘ composition (introduced by chain-rule)
- argmin (introduced by supervised-learning)
- MAE (introduced by loss-functions)
- learning rate η (introduced by gradient-descent, q-learning)
- φ activation (introduced by perceptron)
- hyperplane (introduced by perceptron)
- sigmoid σ (introduced by activation-functions, logistic-regression)
- ReLU (introduced by activation-functions)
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
- Zero gradient at a minimum or maximum (introduced by gradients)
- Determinant from pivots and row swaps (introduced by determinants)
- Row operations (row addition, row swap) (introduced by determinants, inverses-linear-systems)
- Pivot (introduced by determinants, rank-span)
- A(x+y)=Ax+Ay (introduced by rank-span)
- Matrix shape notation R^{m×n} (introduced by matrices)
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
