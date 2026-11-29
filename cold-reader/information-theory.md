# Entropy, cross-entropy and KL divergence

## Recap

- **Probability basics:** A distribution lists outcome probabilities between 0 and 1, adding to 1. An expected value is a probability-weighted average. Independent events are events where knowing one happened does not change the chance of the other. Independent chances multiply.
- **Derivatives:** For any base, the logarithm of a product equals the sum of the logarithms: $\log(ab)=\log a+\log b$.

### What does information theory measure?

Information theory measures surprise, meaning how unexpected an outcome is given its probability.

A weather app predicts each day's main weather from three labels, sunny, cloudy or rainy, by assigning a probability to each. The most probable label is its pick. Accuracy counts how often that pick is right, but misses whether the app said 51% or 99%.

Entropy averages the surprise of each outcome using its actual probability. Cross-entropy scores surprise using the forecast probabilities, while still averaging by how often each outcome occurs. That score is a loss, meaning a smaller number marks a better forecast. Subtracting entropy from cross-entropy gives Kullback–Leibler (KL) divergence, the extra surprise from mismatched forecast probabilities.

## 1. Measure how surprising an outcome is

**In short**

- Rare outcomes surprise us more than likely ones when they happen.
- We measure surprise in bits, defining one bit as the surprise of a fair coin's heads or tails.
- Each halving of an outcome's chance adds one more bit.
- When independent outcomes happen together, their surprises add up.

### Rare outcomes tell us more

To judge forecasts, we need a number for how unexpected an outcome is. Suppose sunny days happen half the time, cloudy days a quarter and rainy days a quarter. Listing those chances in order for sun, cloud and rain gives the actual distribution $p=(1/2,1/4,1/4)$.

Rain is rarer than sun, so it gives more surprise, while a certain outcome gives none. A **bit** is the surprise of a 1-in-2 outcome, like a fair coin's heads or tails.

Halving an outcome's probability adds 1 bit, so $1/4$ gives 2 bits and $1/8$ gives 3 bits. The curve shows surprise falling as probability rises, labelled with probability first and surprise second.

Surprise in bits versus probability: 1/8 gives 3 bits, 1/4 gives 2, 1/2 gives 1 and 1 gives 0

### Measure surprise with a base-two logarithm

A base-two logarithm, $\log_2 x$, is the power of $2$ that equals $x$, counting doublings from $1$ to $x$: three doublings give $2^3=8$, so $\log_2 8=3$. Because $2^k$ rises smoothly, numbers between $2$ and $4$ have logarithms between $1$ and $2$, matching the curve above.

For **surprise**, write $r$ for the single outcome probability we are scoring, whereas $p$ names the whole distribution.

$$\text{surprise}=\log_2\frac{1}{r}\text{ bits}$$

Rarer outcomes have larger reciprocals $1/r$ and larger surprises; halving probability doubles $1/r$ and adds one bit. Because surprise climbs without bound toward probability zero, the plot stops at $1/8$ to fit.

### Why a logarithm?

Toss a fair coin twice, so the first result tells us nothing about the second. Learning both results together gives the same information as learning them separately, so their total surprise should match.

By independence, the second toss still has chance $1/2$ of heads after the first lands heads, so for two heads:
$$\begin{aligned}P(\text{two heads})&=\tfrac12\times\tfrac12=\tfrac14 &&\text{multiply independent chances}\\\text{surprise}&=\log_2 4=2 &&\text{score the combined outcome}\\1+1&=2 &&\text{check the separate bit scores}\end{aligned}$$
By the recap's product rule, $\log_2(2\times 2)=\log_2 2+\log_2 2$, so multiplying chances turns into adding surprises. Using $1/r$ itself without a logarithm would multiply independent scores and give a certain outcome ($r=1$) a score of $1$ when it should score $0$.

**Worked example**

Let's find the surprise of a sunny day and a rainy day from our weather distribution $p=(1/2,1/4,1/4)$.

1. **Find the reciprocals.** We divide 1 by each probability.
   $$\begin{aligned}1/(1/2)&=2 &&\text{sun's reciprocal}\\1/(1/4)&=4 &&\text{rain's reciprocal}\end{aligned}$$

2. **Count the doublings.** One doubling reaches 2, while two reach 4.
   $$\begin{aligned}\log_2 2&=1 &&\text{sun's surprise in bits}\\\log_2 4&=2 &&\text{rain's surprise in bits}\end{aligned}$$

Cloud has the same probability and surprise as rain. Both give more surprise than sun.

**Problem 1**

What does the surprise of an outcome measure?

- How unlikely that outcome was before it happened.
- How many other outcomes happened at once.
- How often that outcome has already happened.

**Problem 2**

Why does rain give 2 bits in the worked weather example, while sun gives 1?

- Rain has half the probability, so its surprise must halve.
- Rain has twice the probability, so its surprise doubles.
- Rain has half the probability, so its reciprocal needs one more doubling.

## 2. Find the average surprise

**In short**

- Each possible outcome has a surprise score.
- Weighting each outcome's surprise by its actual probability and adding them up gives entropy.
- For a fixed number of outcomes, entropy is greatest when every outcome is equally likely.

### From one day to many

Now that we know how to score a single day's weather, how do we summarise the surprise across many days? Because sunny days happen more often than rainy days, we need an average that weights each outcome by how often it occurs.

**Entropy** is the expected surprise of a distribution, written $H(p)$. Here $p$ gives the actual outcome probabilities.

$$H(p)=p_1\log_2\frac{1}{p_1}+p_2\log_2\frac{1}{p_2}+\dots$$

The entries $p_1,p_2$ are the probabilities of the first and second outcomes. The dots include the rest. Each term weights a surprise by its actual probability.

### Outcomes that never happen

An outcome with probability $0$ never occurs, so it adds nothing to the long-run average surprise. When you calculate entropy from the formula, treat any $p=0$ term as $0$ directly and skip dividing by zero, since $1/0$ is undefined.

### Compare different distributions

To see how entropy grows as uncertainty spreads across more outcomes, let's compare a few simple cases. First, imagine a lamp that lights one of four colours on each try: red, blue, green or yellow. If red is certain, its surprise is $0$ bits, so the entropy is $0$ bits. A fair coin spreads probability evenly across two outcomes, each giving $1$ bit, so its entropy is $1$ bit. If all four lamp colours are equally likely, each gives $\log_2 4=2$ bits, so their entropy is $2$ bits.

In the chart below, each bar's height is one outcome's probability, and the number in bits underneath is the entropy of that whole distribution. Weather sits in the middle at $1.5$ bits, which we'll compute in the worked example. R, B, G and Y mean red, blue, green and yellow. H and T mean heads and tails.

Probability bars for red certain, a fair coin, weather and four equal lights, with entropies 0, 1, 1.5 and 2 bits. Light bars are red, blue, green and yellow. Coin bars are heads and tails. Weather bars are sun, cloud and rain

What if the four lamp colours are no longer equally likely? Suppose red lights up on half the trials, blue on a quarter, and green and yellow on an eighth each, giving $p=(1/2,1/4,1/8,1/8)$. First we find each colour's surprise, then we average:
$$\begin{aligned}\log_2 2&=1 &&\text{red's surprise}\\\log_2 4&=2 &&\text{blue's surprise}\\\log_2 8&=3 &&\text{green's and yellow's surprise}\\H(p)&=\tfrac12(1)+\tfrac14(2)+\tfrac18(3)+\tfrac18(3) &&\text{weight by actual probabilities}\\&=1.75 &&\text{add, in bits}\end{aligned}$$

Making one colour more likely than the others makes the result more predictable, which lowers the average surprise below $2$ bits. For any fixed number of outcomes, equal probabilities give the largest entropy, though we won't prove that general fact here. Zero is the minimum because surprises cannot be negative.

**Worked example**

Let's compute the weather's entropy.

1. **Find each weather outcome's surprise.** For sun, cloud and rain, take logarithms of the reciprocals of $1/2,1/4,1/4$.
   $$\text{surprises: }1,\ 2,\ 2\text{ bits}$$

2. **Weight and add.** To average across days, each surprise must count in proportion to how often it occurs.
   $$H(p)=\frac12\times1+\frac14\times2+\frac14\times2=1.5\text{ bits}$$

Be careful not to average the three surprises equally. That incorrectly treats rainy and sunny days as equally common:
$$\begin{aligned}(1+2+2)/3&=5/3 &&\text{incorrect equal weighting}\\&\approx1.667 &&\text{incorrect average in bits}\end{aligned}$$

**Problem 1**

What is entropy?

- The surprise averaged with equal weight for every outcome.
- The surprise averaged using the actual probabilities.
- The largest surprise among the possible outcomes.

**Problem 2**

Why does the worked entropy calculation multiply the sunny surprise by $1/2$?

- Sunny days are half as surprising as every possible outcome.
- Sunny days must be discounted because they are easy to predict.
- Sunny days account for half the days in the actual distribution.

## 3. Score the app's forecasts

**In short**

- We score a forecast using the surprise of the probability it gave to what actually happened.
- Giving tiny probability to the actual outcome pays a much larger penalty than a hesitant forecast.
- Averaging those penalties over how often each outcome really happens gives cross-entropy.

### Score one day's forecast

Suppose a weather app forecasts $q=(1/4,1/4,1/2)$ for sun, cloud and rain every day. We call these possible answers **classes**.

On each recorded day, the weather that occurred is its **label**. Pairing a day's forecast with its label makes a **labelled example**, such as $(1/4,1/4,1/2)$ paired with sun.

A **classification loss** scores one prediction over categories (classes). **Categorical log loss** is the surprise in bits of the forecast probability given to the observed label. By the reciprocal rule, $-\log_2 q=\log_2(1/q)$, so:

$$\text{loss}=-\log_2 q_{\text{label}}=\log_2\frac{1}{q_{\text{label}}}$$

Here $q_{\text{label}}$ is the forecast probability given to the observed class. If sun occurs, the loss is $\log_2 4=2$ bits; the app's rain pick adds no separate penalty.

Varying $q_{\text{label}}$ shows how the loss behaves:

- $q_{\text{label}}=1/2$ gives $\log_2 2=1$ bit.
- $q_{\text{label}}=1/8$ gives $\log_2 8=3$ bits.
- $q_{\text{label}}=1$ gives $\log_2 1=0$ bits.

Because forecast probabilities add to $1$, putting nearly all weight on a wrong class leaves little for the true class and creates a large loss. A hesitant forecast leaving more probability on the true class pays less, while accuracy treats both wrong picks equally.

### Average the daily losses

Weather still follows $p=(1/2,1/4,1/4)$. Sun occurs on half the days, so its loss gets weight $1/2$. **Cross-entropy** averages these daily losses, calculating surprise from forecast probabilities while weighting it by actual probabilities.

$$H(p,q)=p_1\log_2\frac{1}{q_1}+p_2\log_2\frac{1}{q_2}+\dots$$

Here $p_1,q_1$ are sun's actual and forecast probabilities, $p_2,q_2$ are cloud's, and the dots cover remaining classes. Any class $i$ with $p_i=0$ contributes $0$ directly: an extra class snow with $p_4=0$ adds no term of its own, though giving it forecast probability leaves less for classes that occur.

### What if the forecast assigns zero probability?

As $q$ shrinks toward $0$, $\log_2(1/q)$ grows without bound, so giving probability $0$ to a possible outcome ($p_i>0$) yields infinite log loss when it happens. With positive weight $p_i$, that single infinite term makes cross-entropy infinite.

**Worked example**

Let's average this app's losses over 100 days.

1. **Find the loss for each weather class.** The forecast gives sun and cloud $1/4$ each and rain $1/2$, so each kind of day gets one of three losses.
   $$\begin{aligned}\log_2 4&=2 &&\text{sunny day's loss}\\\log_2 4&=2 &&\text{cloudy day's loss}\\\log_2 2&=1 &&\text{rainy day's loss}\end{aligned}$$

2. **Average across the 100 days.** With actual probabilities $p=(1/2,1/4,1/4)$, 100 typical days consist of 50 sunny, 25 cloudy and 25 rainy days. Add the losses across all 100 days, then divide by 100 (weighting each class by its fraction $1/2$, $1/4$ and $1/4$).
   $$\begin{aligned}50\times2+25\times2+25\times1&=175 &&\text{total loss over the days}\\H(p,q)&=175/100=1.75 &&\text{average loss in bits}\end{aligned}$$

This average classification loss is cross-entropy. Its $1.75$ bits exceed the $1.5$ bits of entropy we would get if the app's forecast matched the actual probabilities; next, we'll measure that gap directly.

**Problem 1**

For a true probability distribution $p$ and a forecast distribution $q$ over the same outcomes, which probabilities are used in cross-entropy $H(p,q)$?

- Predictions q supply both the weights and the surprises.
- Actual probabilities p weight the surprises calculated from predictions q.
- Predictions q weight the surprises calculated from actual probabilities p.

**Problem 2**

Why does the worked average of the app's daily losses use $1/2\times2$ for sun?

- Sun happens half the time, and its forecast probability gives 2 bits.
- Sun happens one quarter of the time and gives a half-bit surprise.
- Sun happens half the time and every correct prediction costs 2 bits.

## 4. Measure the cost of wrong forecasts

**In short**

- Even a forecast matching the actual probabilities leaves some surprise, and that average is the entropy.
- Subtracting it from cross-entropy gives KL divergence, the extra surprise from mismatched forecasts.
- Lowering cross-entropy lowers that extra cost, which reaches zero when forecasts match actual probabilities.

### Compare with the baseline

Our weather app had cross-entropy $1.75$ bits, while weather's entropy is $1.5$ bits. Even forecasting the exact actual probabilities $p=(1/2,1/4,1/4)$ leaves $1.5$ bits of unavoidable surprise. Subtracting that entropy leaves the extra loss from mismatched forecasts.

**Kullback–Leibler divergence**, or **KL divergence**, measures the extra average surprise from predicting $q$ when outcomes follow $p$. In $\mathrm{KL}(p\Vert q)$, the double bar separates actual $p$ on the left from forecast $q$ on the right.

$$\mathrm{KL}(p\Vert q)=H(p,q)-H(p)$$

When $q=p$, both averages match, so KL is $0$. Shifting probability away from $p$ helps one outcome while hurting another, and because surprise climbs steeply near zero, the extra penalty outweighs the savings. Cross-entropy never falls below $H(p)$ and reaches it only at $q=p$, so KL is never negative (unproved here).

On a fair coin, $p=(1/2,1/2)$, forecasting $q=(1/4,3/4)$ lowers tails' loss below $1$ bit but pushes heads to $2$ bits, raising the average above $1$ bit:
$$\begin{aligned}\log_2 4&=2 &&\text{heads loss in bits}\\\log_2(4/3)&\approx0.415 &&\text{tails loss in bits}\\H(p,q)&\approx(2+0.415)/2\approx1.208 &&\text{average using equal chances}\\\mathrm{KL}(p\Vert q)&\approx1.208-1=0.208 &&\text{extra surprise above entropy}\end{aligned}$$

### Swap actual and forecast probabilities

Compare a coin that always lands heads, $a=(1,0)$, with a fair coin, $b=(1/2,1/2)$. We can use either as the actual distribution and the other as the forecast.

| Actual | Forecast | Cross-entropy | KL divergence |
| --- | --- | --- | --- |
| $a$ | $b$ | $H(a,b)$ | $\mathrm{KL}(a\Vert b)=H(a,b)-H(a)$ |
| $b$ | $a$ | $H(b,a)$ | $\mathrm{KL}(b\Vert a)=H(b,a)-H(b)$ |

We'll compute both below. Swapping $a$ and $b$ changes both the cross-entropy and the subtracted entropy, so $\mathrm{KL}(a\Vert b)$ and $\mathrm{KL}(b\Vert a)$ can differ. Unlike an ordinary distance, KL depends on which distribution is actual.

### Why lowering cross-entropy helps

When we improve a forecast, the actual distribution $p$ (the **target distribution**) stays fixed, so $H(p)$ stays fixed. Because $\mathrm{KL}(p\Vert q)=H(p,q)-H(p)$, lowering a finite cross-entropy lowers KL by the same amount, pushing $q$ closer to $p$ without computing $H(p)$. If $q_i=0$ where $p_i>0$, both are infinite.

**Worked example**

Let's return to the weather app, where actual probabilities are $p=(1/2,1/4,1/4)$ with entropy $1.5$ bits, and compare the app's original forecast $q=(1/4,1/4,1/2)$ (cross-entropy $1.75$ bits) with a matching forecast.

1. **Subtract entropy from cross-entropy.** Remove the unavoidable surprise.
   $$\mathrm{KL}(p\Vert q)=1.75-1.5=0.25\text{ bits}$$

2. **Score matching probabilities.** Match the actual probabilities with $q_{\text{new}}=p=(1/2,1/4,1/4)$.
   $$H(p,q_{\text{new}})=\frac12\times1+\frac14\times2+\frac14\times2=1.5\text{ bits}$$

3. **Subtract the unchanged entropy.** Entropy is still 1.5 bits.
   $$\mathrm{KL}(p\Vert q_{\text{new}})=1.5-1.5=0\text{ bits}$$

Now let's calculate both orders in the coin table.

4. **Take the always-heads coin $a=(1,0)$ as the actual distribution and the fair coin $b=(1/2,1/2)$ as the forecast.** Only heads occurs, and the forecast gives heads probability $1/2$, so we score that one outcome and subtract $H(a)$.
   $$\begin{aligned}H(a,b)&=1\times\log_2 2=1 &&\text{forecast loss in bits}\\H(a)&=0 &&\text{a certain outcome has no surprise}\\\mathrm{KL}(a\Vert b)&=1-0=1 &&\text{subtract entropy}\end{aligned}$$

5. **Swap them: take the fair coin $b=(1/2,1/2)$ as the actual distribution and $a=(1,0)$ as the forecast.** Now tails happens half the time, while the forecast gives tails probability $0$. Because its surprise grows without bound as the forecast probability approaches $0$, we cannot evaluate it as a finite number, and that single infinite term makes both cross-entropy and KL infinite:
   $$\begin{aligned}H(b,a)&=\infty &&\text{tails has positive actual chance and zero forecast probability}\\\mathrm{KL}(b\Vert a)&=\infty-1=\infty &&\text{subtract the fair coin's 1-bit entropy}\end{aligned}$$

Giving positive probability to every outcome that can occur avoids infinite cross-entropy.

**Problem 1**

What does KL divergence $\mathrm{KL}(p\Vert q)$, with actual probabilities p and forecast probabilities q, measure?

- The fraction of examples on which the selected class is wrong.
- The extra average surprise caused by using q instead of p.
- The average surprise that remains even when q equals p.

**Problem 2**

Why does the weather example subtract 1.5 from 1.75 bits?

- To remove the number of wrong class picks from the model score.
- To make the answer identical whichever distribution is actual.
- To remove the baseline average surprise from the app's score.

## Key takeaways

- Surprise is $\log_2(1/r)$ bits. Entropy averages it using actual probabilities, $H(p)=p_1\log_2(1/p_1)+p_2\log_2(1/p_2)+\dots$.
- Cross-entropy averages forecast surprises using actual probabilities, $H(p,q)=p_1\log_2(1/q_1)+p_2\log_2(1/q_2)+\dots$.
- A labelled example has categorical log loss $-\log_2 q_{\text{label}}=\log_2(1/q_{\text{label}})$, where $q_{\text{label}}$ is the forecast probability given to the observed label. Averaging that loss across recorded examples gives cross-entropy, penalising forecasts that leave tiny probability for what actually happens.
- KL is $\mathrm{KL}(p\Vert q)=H(p,q)-H(p)$. Swapping actual and forecast probabilities can change it. With fixed actual probabilities, lower cross-entropy lowers KL.

**Next:** A later lesson shows how to build a model that predicts a probability for each label.

---

# What a learner starting Entropy, cross-entropy and KL divergence (information-theory) has been taught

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

## Notation and ideas already taught
- limit notation (introduced by derivatives)
- e powers (introduced by derivatives)
- ln (introduced by derivatives)
- P(A) event-probability notation (introduced by probability-basics)
- joint probability (introduced by probability-basics)
- Log product, quotient and reciprocal rules (introduced by derivatives)
- Change of log base (introduced by derivatives)
- df/dx notation (introduced by derivatives)
- Solve f'(x)=0 for a top or bottom (introduced by derivatives)
- P(A and B)=P(A)P(B) (introduced by probability-basics)
- Natural log and exponential inverses (introduced by derivatives)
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
