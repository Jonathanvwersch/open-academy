# Gaussian distribution

## Recap

- **Probability basics:** A distribution describes the chances for a random value $X$, such as a die roll. $E[X]$ means the expected value of $X$, its long-run average. For independent events, multiply their chances to find the chance of both.
- **Mean, variance and confidence intervals:** The mean is the average. Sample variance estimates population spread by adding the squared deviations from the sample mean and dividing by $n-1$, where $n$ is the sample size. Standard deviation is the square root of variance.

### What is a Gaussian distribution?

A Gaussian, or normal, distribution is a probability model for continuous values, with a bell-shaped curve. The values go along the horizontal axis. The height is called density, and the area under the curve between two values gives the chance of landing between them. The bell peaks at the mean and has matching heights at equal distances on either side. The standard deviation sets its width.

We can list the chances of the six faces of a die. A program answering a request can take any amount of time between two clock readings, so we use a curve to find the chances over whole intervals. That lets us estimate how often a request takes longer than a chosen time.

## 1. Find the centre and spread

**In short**

- The mean is the average and gives the centre of the readings.
- Variance averages squared distances from the mean across a whole distribution.
- The square root of variance is the standard deviation, which puts spread back in the original units.
- The mean and standard deviation fix a Gaussian's centre and shape.

### Readings around a centre

Every **Gaussian** distribution has the same basic bell shape. Its mean moves the bell along the number line and its standard deviation stretches it. Once we choose a Gaussian, those two numbers fix the curve. Other shapes can share the same centre and spread.

The **mean** is the average value. For a distribution we write it as $\mu$, the Greek letter mu. For a list, add the readings and divide by how many there are. Say a program took 97, 99, 100, 101 and 103 milliseconds to answer five requests. Their average is 100 ms.

### Why we square the distances

Subtract the mean to get each reading's **deviation**, its signed distance from the centre. The sign tells us which side the reading is on, and a reading at the mean gives zero:
$$\begin{aligned}97-100&=-3 &&\text{first reading}\\99-100&=-1 &&\text{second reading}\\100-100&=0 &&\text{middle reading}\\101-100&=1 &&\text{fourth reading}\\103-100&=3 &&\text{last reading}\end{aligned}$$
Deviations always average to zero: subtracting the list's average from every reading lowers the average by exactly that amount, even for an uneven list.

The **variance** of a distribution is the average squared distance from its mean. Squaring and taking absolute distances both prevent cancellation. Squaring also gives more weight to faraway readings: tripling a distance multiplies its square by nine. The Gaussian formula uses squared distance to make its height fall smoothly on either side of the peak.

$$\text{variance}=E[(X-\mu)^2]$$

Here $X$ is the random reading. The brackets tell us to average the squared distance, giving more weight to distances that occur more often. Along a smooth curve we can picture this as weighting the squared distances in thin intervals by the chance of landing in each interval.

### Taking the square root

The **standard deviation** is the nonnegative square root of variance, written $\sigma$, the Greek letter sigma.

$$\sigma=\sqrt{\text{variance}}$$

Taking the square root puts the spread in the same units as the readings. The result gives a scale for the distances we see; an individual reading can be closer or farther away. A Gaussian needs $\sigma>0$: at zero, all probability would sit at the mean and there would be no bell with positive width.

**Worked example**

Let's use the five readings to give a Gaussian model a centre and a spread. We'll describe the readings we have by giving each one equal weight. If we were estimating the population variance from an independent sample, we'd divide by $n-1$: using the same sample to find the centre tends to make the squared distances too small. The sample mean of 100 ms is known; the true mean over future requests is still unknown.

1. **Find the mean.** We add the readings and divide by five.
   $$\bar x=\frac{97+99+100+101+103}{5}=100\text{ ms}$$

2. **Average squared distances.** We square each deviation and give all five observed times equal weight to find the variance of this five-value distribution.
   $$\text{variance}=\frac{(-3)^2+(-1)^2+0^2+1^2+3^2}{5}=4\text{ ms}^2$$

3. **Take the square root.** The variance is $4\,\text{ms}^2$: the unit is milliseconds squared. Its square root measures spread in milliseconds.
   $$\sqrt{4\,\text{ms}^2}=2\,\text{ms}$$

We'll give our model mean $\mu=100$ ms and standard deviation $\sigma=2$ ms. By **Gaussian noise** here we mean the random departures of response times from that baseline of 100 ms. We're assuming those departures follow a bell centred at zero. We'll see later how to check that choice.

**Problem 1**

What does the standard deviation describe?

- The location of the largest possible reading.
- Spread around the mean, in the original units.
- The signed average distance from the mean.

**Problem 2**

Why couldn't we measure spread by averaging the signed deviations in the five-reading worked example?

- The deviations always have the same sign.
- The deviations are now in squared milliseconds.
- The positive and negative deviations cancel.

## 2. Read chances from a bell

**In short**

- A smooth curve describes chances for measurements along a number line.
- The area under the curve over an interval gives the chance of landing there.
- For a Gaussian, about two thirds of readings fall within one standard deviation of the mean.

### Grouping response times into intervals

A **histogram** shows how readings fall into intervals. Each bar spans its interval, and its area is the fraction of all readings in that interval. We choose the height by dividing the fraction by the width.

$$\text{bar height}=\frac{\text{fraction in interval}}{\text{interval width}}$$

These bars use model probabilities. The area from 100 to 101 ms is about 0.1915. Dividing by the 1 ms width gives a height of 0.1915 per ms. A histogram with many Gaussian readings and narrow bars would follow the bell. Five readings can't show whether it fits.

The **density** is the smooth curve's height at each response time, measured in probability per millisecond. Multiplying by a width in milliseconds gives an area without units.

The blue curve shows the Gaussian model with mean 100 ms and standard deviation 2 ms. The grey bars show its interval probabilities divided by the 1 ms widths. The curve roughly follows the bar tops. Shading marks the area under the blue curve from 98 to 102 ms, about 68 percent.

### Height times width gives area

Between 100 and 100.1 ms the curve hardly changes from its peak, about 0.20 per ms. A rectangle of that height and width 0.1 ms gives an estimate of the probability: $0.20\times0.1=0.02$.

For wider intervals, fill the interval with rectangles using the curve's height at each midpoint. More, thinner rectangles across the same interval improve the estimate of the exact area, called the **integral**. The shaded area under the blue curve from 98 to 102 ms is about 68%. The **tails** are the regions far to either side, continuing past the picture.

The total area is 1 because every reading lands somewhere on the number line. Each reading has an exact value, but hitting one picked in advance has probability zero: a point has no width. A display rounded to 100 ms covers the interval from 99.5 to 100.5 ms.

### Chances within one, two or three standard deviations

For any Gaussian, about 68%, 95% and 99.7% of its area lies within one, two and three standard deviations of its mean. Shifting the bell moves these intervals with it. Stretching it widens each interval and shrinks its heights in the same proportion, preserving the area.

Be careful when you use these percentages to check a curve's shape. You could flatten the peak by moving some area towards the edges of the innermost interval, and balance the spread by moving other area inward there. All three interval areas would stay the same.

**Worked example**

Let's use our Gaussian model to estimate how often a response time falls outside 96–104 ms. Let $X$ be a reading before rounding.

1. **Measure the distance.** Each endpoint is two standard deviations from 100 ms.
   $$\begin{aligned}\frac{104-100}{2}&=2 &&\text{upper endpoint in standard deviations}\\\frac{96-100}{2}&=-2 &&\text{lower endpoint in standard deviations}\end{aligned}$$

2. **Find the chance inside.** The model puts about 95% of readings within two standard deviations of the mean.
   $$P(96\le X\le104)\approx0.95$$

3. **Find the chance outside.** The complement of an event is everything that can happen when that event doesn't. Here each reading is either inside the interval or outside it, so we subtract the inside chance from 1.
   $$P(X<96\text{ or }X>104)\approx1-0.95=0.05$$

The two tails here are below 96 ms and above 104 ms. They start equally far from the mean, so each accounts for about 2.5% of readings. For comparison, the interval three standard deviations from the mean runs from $100-3\times2=94$ ms to $100+3\times2=106$ ms, with tails beyond both ends.

**Problem 1**

How does a Gaussian model for measurements that can take any value on a number line assign probability to an interval?

- By the area under its density curve across that interval.
- By the number of endpoints in the interval alone.
- By the density at the interval's midpoint alone.

**Problem 2**

Why did the worked example subtract 0.95 from 1 to find the chance outside 96–104 ms?

- Outside always has the same chance as inside.
- The height of every density curve is exactly 1.
- Each reading is either inside the interval or outside it.

## 3. Find the height at any reading

**In short**

- We measure each reading's distance from the centre in standard deviations.
- Squaring that distance makes the formula give matching heights on either side.
- Scaling those heights to keep total area at one gives the Gaussian density formula.

### Distance from the centre

The height of a Gaussian curve above a reading tells us how much probability is packed near that value. We'll calculate the heights at 100 and 102 ms to compare the chances in equally wide, narrow intervals around them.

In the picture, the mean stays at 100 ms. Doubling the spread moves every point twice as far horizontally from 100 ms and halves its height. For example, the point one standard deviation above the mean moves from 101 ms to 102 ms.

Both Gaussian curves peak at 100 ms. The orange curve has twice the standard deviation of the blue curve, so it stretches twice as far from the centre at each fraction of its own peak and is half as tall.

We use the same distance in standard deviations that we used to read areas. To **standardise** a reading $x$, subtract the mean $\mu$ and divide by the standard deviation $\sigma$. Milliseconds cancel in this division. The resulting signed distance is $z$.

$$z=\frac{x-\mu}{\sigma}$$

### How height falls away from the peak

First we'll find the fraction of the peak height at distance $z$. The number $e\approx2.718$ is the fixed base for powers in this formula. Because $e$ is above 1, increasingly negative powers give smaller fractions. A negative power takes a reciprocal, so $e^{-1}=1/e$.

Square $z$ to match distances on either side, halve the square, then give it a minus sign so the fraction falls as distance grows.
$$\begin{aligned}z^2&=\frac{(x-\mu)^2}{\sigma^2}\\z^2/2&=\frac{(x-\mu)^2}{2\sigma^2}\\-z^2/2&=-\frac{(x-\mu)^2}{2\sigma^2}\end{aligned}$$
The **shape factor** $e^{-z^2/2}$ multiplies the peak height. At the centre $z=0$, so $e^0=1$ and we get the full height. At two standard deviations the multiplier is $e^{-2}\approx0.14$. The base $e$ and divisor 2 give this bell a standard deviation of one on the $z$ scale; we'll use that result without deriving it.

### Keeping area equal to one

The **normal density** $f(x)$, read "f of x", is the height above reading $x$. It's the peak height times the shape factor. The constant $\pi$ is about 3.14.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}e^{-(x-\mu)^2/(2\sigma^2)}$$

Plot the shape factor against $z$ and you get a bell peaking at 1. Its area is $\sqrt{2\pi}$, a result we'll use without deriving it. On the reading axis, every unit of width becomes $\sigma$ units, so the area becomes $\sigma\sqrt{2\pi}$. Dividing every height by this area brings the total to 1. The peak multiplier is therefore $1/(\sigma\sqrt{2\pi})$. For the blue curve, $\sigma=1$ ms gives a peak of $1/\sqrt{2\pi}\approx0.40$ per ms.

**Worked example**

Let's compare the height at 102 ms with the peak at 100 ms for a standard deviation of 2 ms. Use a calculator for the powers and square roots.

1. **Standardise the reading.** We measure distance in standard deviations.
   $$z=\frac{102-100}{2}=1$$

2. **Find the shape factor.** Square $z=1$, halve the result and give it a minus sign. A half power means a square root because multiplying two copies of $e^{1/2}$ gives $e^1$. Taking the negative half power gives its reciprocal.
   $$\begin{aligned}e^{-z^2/2}&=e^{-1/2} &&\text{substitute }z=1\\&=1/\sqrt e &&\text{rewrite the negative power}\\&\approx0.61 &&\text{evaluate}\end{aligned}$$

3. **Multiply by the peak height.** Substitute the standard deviation of 2 ms for $\sigma$ in the multiplier $1/(\sigma\sqrt{2\pi})$. Use the unrounded shape factor to calculate the height at 102 ms.
   $$f(102)=\frac{e^{-1/2}}{2\sqrt{2\pi}}\approx0.12\text{ per ms}$$

4. **Compare the two heights.** At 100 ms, $z=0$ and the shape factor is 1. Both heights use the same peak multiplier, about 0.20 per ms, so it cancels when we divide.
   $$\frac{f(100)}{f(102)}=\frac{1}{e^{-1/2}}\approx1.65$$

Multiplying both heights by the same small interval width leaves the ratio unchanged. The model puts about 1.65 times as much probability in a narrow interval around 100 ms as in one of the same width around 102 ms.

If we make $\sigma$ just 0.1 ms, the formula gives a peak near 3.99 per ms. A density can exceed 1 because it measures probability per unit of width. This taller bell is also narrower, and the area under the whole curve is still 1.

**Problem 1**

Keep the mean fixed and double a Gaussian's standard deviation. What happens to its density curve?

- It shifts right and keeps its width and peak height.
- It becomes twice as wide and twice as tall at the peak.
- It becomes twice as wide and half as tall at the peak.

**Problem 2**

Why did the worked example divide 102−100 by 2 before using the shape factor?

- To replace the mean by a larger response time.
- To express distance in standard deviations.
- To turn a density into an interval probability.

## 4. Add dice rolls and delays

**In short**

- More pairs of dice rolls give a middle total like seven than an extreme like two.
- Adding many independent effects can give a bell-shaped distribution.
- Check the model against real readings, especially for unusually large values.

### Adding independent changes

A request may spend time waiting for a worker, running the model and sending the reply. If each stage takes a little longer or shorter than usual, those differences add up. Their total is the noise in the response time. Let's see what adding random contributions does by rolling fair six-sided dice.

With two independent dice, one result tells us nothing about the other. An **ordered pair** keeps track of which die gave which result: $(1,6)$ and $(6,1)$ both make 7, but only $(1,1)$ makes 2. Each of the six first results pairs with six second results, giving 36 equally likely pairs. Divide the number of pairs giving a total by 36 to get its probability.

This chart shows the chance of each total from two fair independent dice. The probability rises from 1 in 36 at a total of 2 to 6 in 36 at a total of 7, then falls symmetrically to 1 in 36 at 12.

The totals for five dice give the bars a rounder outline. The blue Gaussian matches their centre and spread. We'll calculate those two settings and check the match in the worked example.

The grey bars show the exact probabilities for totals of five fair independent dice. Each bar spans the interval from half a unit below its total to half a unit above. The blue Gaussian with the same mean and variance roughly follows the bar tops.

### When a bell becomes useful

In this example, more combinations give middle totals than extreme ones. One version of the **central limit theorem** says that a sum's shape, viewed in standard deviations from its mean, approaches a Gaussian as we add more independent contributions with the same distribution and a limited range. We roll more dice per total. Dividing each total by the number of dice gives the average, with the same shape on a narrower scale.

Other versions allow different effects under additional conditions. As a check, compare each stage's variance across requests with the sum of all the stage variances. A stage that accounts for most of that sum can dominate the shape.

### Limitations

A busy server can slow several stages at once, breaking their independence. Check the model's shape against real response times.

A success count adds ones for successes and zeros for failures. For independent trials with the same success chance, a rule of thumb is to expect at least 10 successes and 10 failures before using a Gaussian. A bell can assign probability to impossible counts, including negative ones. To estimate the chance of exactly 17 successes, use the area from 16.5 to 17.5, just like the bar for a dice total of 17.

**Worked example**

With two dice, we can list the pairs and see why middle totals occur more often. With five dice, we'll see how close a bell comes to the exact chances.

1. **Count pairs.** The six pairs for 7 are $(1,6),(2,5),(3,4),(4,3),(5,2),(6,1)$; only $(1,1)$ gives 2. Divide each count by 36, the total number of equally likely pairs.
   $$\begin{aligned}6\times6&=36 &&\text{all ordered pairs}\\P(\text{sum is }7)&=6/36=1/6 &&\text{six qualifying pairs}\\P(\text{sum is }2)&=1/36 &&\text{one qualifying pair}\end{aligned}$$

2. **Find one die's mean.** We average its six equally likely faces.
   $$\mu=\frac{1+2+3+4+5+6}{6}=3.5$$

3. **Find one die's variance.** We average squared distances from 3.5, just as in step 1 of the lesson.
   $$\text{variance}=\frac{2.5^2+1.5^2+0.5^2+0.5^2+1.5^2+2.5^2}{6}=\frac{35}{12}$$

4. **Find the total's centre and spread.** The mean of the total is the sum of the means. Squaring the total's deviation gives the squared deviations of the individual dice and products of deviations from pairs of dice. Each product averages to zero: for any result of the first die, the second die still has an average deviation of zero. So only the individual variances remain when we average.
   $$\begin{aligned}\mu&=5\times3.5=17.5 &&\text{add five means}\\\text{variance}&=5\times\frac{35}{12}=\frac{175}{12} &&\text{add five independent variances}\end{aligned}$$

These two numbers pick out one Gaussian: the mean sets the centre and the square root of variance sets the width. Compare bar areas with blue curve areas over the same intervals. The bar for 17 spans 16.5 to 17.5. Of the $6^5=7776$ equally likely results, 780 give 17, so its bar area is about 10.0%. The blue curve gives about 10.3% across that interval.

For response times, draw a histogram of observed readings and compare the fractions in its intervals with the Gaussian areas. Check whether the peak is in the right place, whether equal distances on both sides have similar chances, and whether large delays occur more often than predicted. From 149 to 151 ms, even the closest endpoint is $(149-100)/2=24.5$ standard deviations above the mean. The height there is below $10^{-130}$ per ms and the curve falls across the interval. Its area is less than the 2 ms width times that height. Frequent genuine delays in this interval would call for a model with more probability far from the mean.

For a count, imagine 100 independent requests with a 99% success chance. Before observing anything, we expect $100\times0.99=99$ successes and $100\times0.01=1$ failure. The count piles up near its upper limit of 100. Even with many trials and many expected successes, the small expected number of failures makes the bell a poor fit.

**Problem 1**

Which situation supports an approximately Gaussian total under the central limit theorem?

- Adding many independent effects with the same distribution and a limited range of sizes.
- Repeating one shared disturbance many times in a sum.
- Choosing one measurement from any distribution at all.

**Problem 2**

Why was a sum of 7 six times as likely as a sum of 2 for two fair independent dice?

- The second die changes its result to balance the first.
- Six ordered pairs give 7, while only one gives 2.
- Each die favours middle faces over extreme faces.

## Key takeaways

- The mean $\mu$ gives the centre, variance averages squared distances, and $\sigma=\sqrt{\text{variance}}$ gives spread in the original units.
- A Gaussian has total area 1. Interval areas give probabilities, with about 68%, 95% and 99.7% within one, two and three standard deviations.
- The density at $x$ is $f(x)=\frac{1}{\sigma\sqrt{2\pi}}e^{-z^2/2}$, where $z=(x-\mu)/\sigma$ is the signed distance from the centre in standard deviations. Greater spread makes the bell wider and lower.
- Adding many independent small effects can give a bell-shaped total. Check whether the Gaussian captures the observed shape, including the frequency of large delays.

**Next:** Maximum likelihood means choosing the model settings that make the observed data most likely. For independent response times, we'll try different means and spreads and multiply the density heights at the same observed readings. A larger product means that the model puts more probability in narrow intervals around those readings taken together.

---

# What a learner starting Gaussian distribution (gaussian-distribution) has been taught

## Required topics (hard prerequisites, direct or through a chain), prerequisites first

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

## Notation and ideas already taught
- P(A) event-probability notation (introduced by probability-basics)
- normal curve (introduced by descriptive-statistics)
- exact confidence interval (introduced by descriptive-statistics)
- joint probability (introduced by probability-basics)
- P(A and B)=P(A)P(B) (introduced by probability-basics)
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
- limit notation (introduced by derivatives)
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
