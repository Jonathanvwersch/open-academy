# Chain rule

## Recap

- **Derivatives:** The derivative of a function is its slope at one input, which says how fast the output changes there. A small nudge changes the output by about the derivative times the nudge. Powers follow $(x^n)'=nx^{n-1}$.
- **Partial derivatives:** For a function of several inputs, the partial derivative $\partial f/\partial u$ is its slope when only $u$ moves and every other input is held fixed.

### What is the chain rule?

The chain rule tells us how to find a derivative when a calculation happens in steps, with each step's output feeding into the next. We find how fast each step responds to its own input, and then multiply those rates together.

A prediction of house price might multiply the floor area by an adjustable price per square metre, called a weight. Changing that weight changes the prediction and then the loss, a number that measures prediction error. The chain rule connects those two changes so a training program can adjust the weight to reduce the loss.

## 1. Multiply the rates along a chain

**In short**

- In a chain of calculations, each step passes its change to the next.
- Each step scales the change it receives by its own rate.
- Multiplying those rates gives the output's rate of change from the original input.

### A nudge passing through two steps

The chain rule multiplies the rates of the steps in a calculation to find its overall rate of change. Let's start with a step that triples its input, $u=3x$, and a step that doubles what it receives, $y=2u$. We'll call $u$ the in-between value, because it's the output of the first step and the input of the second.

The picture shows $x$, $u$ and $y$ on three number lines with the same scale. Nudge $x$ by $0.1$, shown in orange on the top line. We'll write $\Delta$ for "change in" as we follow the nudge.
$$\begin{aligned}\Delta u&=3\times0.1=0.3 &&\text{triple the input nudge}\\\Delta y&=2\times0.3=0.6 &&\text{double the received change}\\\frac{\Delta y}{\Delta x}&=0.6/0.1=6 &&\text{compare output and input changes}\end{aligned}$$
The total rate $6$ is the product of the rates $3$ and $2$.

Three number lines for x, u and y on the same scale. An orange nudge of 0.1 in x becomes 0.3 in u after the step u equals 3x, and 0.6 in y after the step y equals 2u

### The chain rule

This works with changing rates too. From the derivatives lesson, a small change in a step's output is approximately its derivative times the change it receives. So the first step's estimate for $\Delta u$ becomes the second step's input nudge.

$$\begin{aligned}\Delta u&\approx\frac{du}{dx}\cdot\Delta x &&\text{estimate the first change}\\\Delta y&\approx\frac{dy}{du}\cdot\Delta u &&\text{estimate the second change}\\&\approx\frac{dy}{du}\cdot\frac{du}{dx}\cdot\Delta x &&\text{put the first estimate into the second}\end{aligned}$$

As the input nudge shrinks, the output change per unit of input approaches the product of the two derivatives. This gives the **chain rule** for the derivative of $y$ with respect to $x$.

$$\frac{dy}{dx}=\frac{dy}{du}\cdot\frac{du}{dx}$$

The letters in the derivative notation tell us which output and input to compare. Here $\frac{dy}{du}$ is how fast $y$ changes as $u$ changes, and $\frac{du}{dx}$ is how fast $u$ changes as $x$ changes. The $du$ looks like it cancels, but each derivative is a single rate. The nudge calculation explains why multiplying the rates works. A longer chain just multiplies more rates.

### How the second rate changes the answer

Try a first step that quadruples its input, $u=4x$. Now see what happens when the second step reverses the change or leaves the output fixed.

- If $y=-u$, the second rate is $-1$. The overall rate is $-1\times4=-4$, so $y$ falls when $x$ rises.
- If $y=7$ for every $u$, the second rate is $0$. The overall rate is $0\times4=0$, so $y$ stays at $7$ as $x$ changes.

Be careful if you're tempted to add the rates. The second step acts on the change that the first step has already scaled. Scaling that change again multiplies the two rates.

**Worked example**

Let's use the chain rule on an everyday chain of rates. A car drives at $50$ km per hour, uses $0.08$ litres of fuel per km, and fuel costs $1.5$ pounds per litre. Time $t$ determines the distance $s$, distance determines the fuel used $F$, and fuel determines the cost $C$. How fast does the cost grow, in pounds per hour?

1. **Write down each step's rate.** Each number in the question is the rate of one step in the chain.
   $$\begin{aligned}\frac{ds}{dt}&=50 &&\text{distance per hour}\\\frac{dF}{ds}&=0.08 &&\text{fuel per kilometre}\\\frac{dC}{dF}&=1.5 &&\text{cost per litre}\end{aligned}$$

2. **Write the chain rule for three steps.** With three steps there are three rates to multiply.
   $$\frac{dC}{dt}=\frac{dC}{dF}\cdot\frac{dF}{ds}\cdot\frac{ds}{dt}$$

3. **Put in the numbers.** Each rate scales the change passed on by the step before it.
   $$\frac{dC}{dt}=1.5\times0.08\times50=6$$

4. **Check the units.** The units of each rate cancel against the next, which is a good sign we multiplied the right things.
   $$\frac{\text{pounds}}{\text{litre}}\times\frac{\text{litres}}{\text{km}}\times\frac{\text{km}}{\text{hour}}=\frac{\text{pounds}}{\text{hour}}$$

So driving costs $6$ pounds an hour. We can follow a change through a price prediction in the same way.

Suppose a house sold for $190$ thousand pounds and has $100$ square metres of floor area. Our prediction rule multiplies that area by an adjustable price per square metre $w$, called a weight. With $w=2$ thousand pounds per square metre, the predicted price $p=100w$ is $200$ thousand pounds.

To score the error, square the gap between the predicted and sale prices. This gives a loss of $L=(p-190)^2$. Let's find how fast that score is changing with the weight.

$$\begin{aligned}\frac{dp}{dw}&=100 &&\text{find the prediction rate}\\\frac{dL}{dp}&=2(p-190) &&\text{differentiate the squared gap}\\&=2(200-190)=20 &&\text{evaluate at the prediction}\\\frac{dL}{dw}&=20\times100=2000 &&\text{multiply the rates}\end{aligned}$$

The rate is positive, so a small increase in the weight raises the loss. A small decrease brings the prediction closer to the sale price.

**Problem 1**

The in-between value $u$ changes $3$ times as fast as $x$, and $y$ changes $2$ times as fast as $u$. How fast does $y$ change compared with $x$?

- $1.5$ times as fast, because you divide the first rate by the second.
- $6$ times as fast, because the rates multiply.
- $5$ times as fast, because the two rates add.
- $2$ times as fast, because only the last step reaches $y$.

**Problem 2**

In step 3 of the car example, why are $1.5$, $0.08$ and $50$ multiplied rather than added?

- Multiplying always gives a bigger number than adding.
- The three numbers have the same units, so they can be multiplied.
- Each step scales the change it receives from the step before.
- Adding would also work; multiplying is just shorter.

## 2. Differentiate a formula inside a formula

**In short**

- A formula inside another formula is a chain of two steps.
- The outer step's slope, or rate of change, depends on the inner step's output.
- Find that outer slope and multiply by the inner slope to get the full derivative.

### Splitting a formula into two steps

A formula inside another formula gives us a chain of two steps. The inside formula runs first, and its result goes into the outside formula.

Take $y=(3x+1)^2$. The **inner** step gives $u=3x+1$, then the **outer** step squares it, so $y=u^2$. Follow $x=1$ through the picture to see which value the outer step receives.
$$\begin{aligned}u&=3\times1+1=4 &&\text{find the inner value}\\y&=4^2=16 &&\text{square it}\\\frac{du}{dx}&=3 &&\text{differentiate the inner step}\\\frac{dy}{du}&=2u &&\text{differentiate the outer step}\\&=2\times4=8 &&\text{put in }u=4\\\frac{dy}{dx}&=8\times3=24 &&\text{multiply the rates}\end{aligned}$$

The combined rate of $24$ is the slope of $y$ as a function of $x$ at $x=1$. We can use it to predict what happens if we raise $x$ by a small amount, say $0.01$.
$$\Delta y\approx24\times0.01=0.24$$

The value x equals 1 passes through two boxes. The inner step u equals 3x plus 1 gives u equals 4 with rate 3. The outer step y equals u squared gives y equals 16 with rate 2u, which is 8 at u equals 4. So the slope is 8 times 3, which is 24, and a nudge of 0.01 in x moves y by about 0.24

### The rule for a formula inside a formula

A **composite function** applies one function to the output of another. Call the inner function $g$, so $u=g(x)$, and the outer function $f$, so $y=f(u)$. We write $f\circ g$, read "f after g", for the function that applies $g$ first and then $f$, so $(f\circ g)(x)=f(g(x))$. The chain rule for a composite function is

$$(f\circ g)'(x)=f'(g(x))\cdot g'(x)$$

Here $f'(g(x))$ is the outer rate at the inner value, and $g'(x)$ is the inner rate. Let's find the derivative for any $x$ in our example, where $g(x)=3x+1$ and $f(u)=u^2$.
$$\begin{aligned}f'(u)&=2u &&\text{differentiate the outer step}\\f'(g(x))&=2(3x+1) &&\text{put }u=3x+1\text{ into }2u\\g'(x)&=3 &&\text{differentiate the inner step}\\(f\circ g)'(x)&=2(3x+1)\cdot3 &&\text{multiply the rates}\\&=6(3x+1) &&\text{combine the constants}\end{aligned}$$

### The outer rate depends on x

The inner rate stays $3$, but the outer rate $2u$ changes with the value it receives.

| Input $x$ | Inner value $u$ | Outer rate $2u$ | Overall rate $\frac{dy}{dx}$ |
| --- | --- | --- | --- |
| $1$ | $4$ | $8$ | $8\times3=24$ |
| $-\frac13$ | $0$ | $0$ | $0\times3=0$ |
| $-1$ | $-2$ | $-4$ | $-4\times3=-12$ |

At $x=-\frac13$ the inner value is zero, so the graph of $y=(3x+1)^2$ is flat there. At $x=-1$ the inner value is negative, so the graph falls as $x$ increases near that point.

Be careful not to stop at the power rule and write $2(3x+1)$. That's only the outer rate. The bracket changes $3$ times as fast as $x$, so we still have to multiply by $3$.

The house-price loss works the same way. Finding the gap between the prediction and the sale price is the inner step, and squaring it is the outer step.

**Worked example**

Let's find the slope of $y=(2x-1)^3$ at $x=2$, and then check it with a small nudge.

1. **Name the inner and outer steps.** The bracket is worked out first, so it's the inner step, and the cube is the outer step.
   $$u=2x-1,\qquad y=u^3$$

2. **Find the inner value and the inner rate.** We need the value of $u$ at $x=2$, because the outer rate depends on it.
   $$\begin{aligned}u&=2\times2-1=3 &&\text{find the inner value}\\\frac{du}{dx}&=2 &&\text{differentiate the inner step}\end{aligned}$$

3. **Find the outer rate at that inner value.** The power rule gives $3u^2$, and we put in $u=3$.
   $$\begin{aligned}\frac{dy}{du}&=3u^2 &&\text{use the power rule}\\&=3\times3^2=27 &&\text{evaluate at }u=3\end{aligned}$$

4. **Multiply.** The chain rule multiplies the outer rate by the inner rate.
   $$\frac{dy}{dx}=27\times2=54$$

5. **Check with a nudge of $0.01$.** Compare the slope's prediction with the actual change.
   $$\begin{aligned}\Delta y&\approx54\times0.01=0.54 &&\text{predict the rise}\\u&=2(2.01)-1=3.02 &&\text{find the new inner value}\\3.02^3&=27.543608 &&\text{cube it}\\\Delta y&=27.543608-27\approx0.54 &&\text{subtract the old output}\end{aligned}$$

So the slope at $x=2$ is $54$, and the nudge agrees with it.

**Problem 1**

How do you differentiate $f(g(x))$, a formula $g$ inside a formula $f$?

- Differentiate $f$, evaluate it at $g(x)$, and multiply by $g'(x)$.
- Differentiate $f$ and evaluate it at $g(x)$; nothing else is needed.
- Multiply $f'(x)$ by $g'(x)$, both evaluated at $x$.
- Add $f'(x)$ and $g'(x)$.

**Problem 2**

In step 4 of the worked example for $y=(2x-1)^3$, why is the outer rate $27$ multiplied by $2$?

- The bracket $2x-1$ changes $2$ times as fast as $x$, and the cube responds to the bracket.
- Because $x=2$ at this point.
- To undo the $-1$ in the bracket.
- Because the power rule for $u^3$ always gives a factor of $2$.

## 3. Add the changes along two routes

**In short**

- One input can affect the output through several routes.
- Multiplying the rates along one route measures that route's contribution.
- Add every route's contribution to get the full derivative.

### One input, two routes

A **route** is a path from the input to the output. If there are two routes, multiply the rates along each one, then add the results.

Let $u=2x$ and $v=x+3$, with output $f=uv$. The diagram shows the rates at $x=1$. Follow the blue route through $u$ and the green route through $v$.

Both $u$ and $v$ depend on $x$ alone, so their rates are ordinary derivatives. The function $f$ has two inputs, so the last leg of each route uses a partial derivative. We hold one input fixed while the other changes.
$$\begin{aligned}u&=2 &&\text{evaluate the first value}\\v&=4 &&\text{evaluate the second value}\\\frac{\partial f}{\partial u}&=v=4 &&\text{hold }v\text{ fixed}\\\frac{\partial f}{\partial v}&=u=2 &&\text{hold }u\text{ fixed}\end{aligned}$$

A diagram at x equals 1. A blue route goes from x to u equals 2x with rate 2, then to f equals uv with rate v equals 4. A green route goes from x to v equals x plus 3 with rate 1, then to f with rate u equals 2. The blue route gives 4 times 2, which is 8, the green route gives 2 times 1, which is 2, and df/dx is 10

### Multiply along each route, then add

Multiply the rates on each route. Then add the products to find how fast $f$ changes with $x$.
$$\begin{aligned}\frac{\partial f}{\partial u}\frac{du}{dx}&=4\times2=8 &&\text{blue route}\\\frac{\partial f}{\partial v}\frac{dv}{dx}&=2\times1=2 &&\text{green route}\\\frac{df}{dx}&=8+2=10 &&\text{add both routes}\end{aligned}$$
If $f$ depends on $u$ and $v$, and both depend on $x$, the **multivariable chain rule** is

$$\frac{df}{dx}=\frac{\partial f}{\partial u}\cdot\frac{du}{dx}+\frac{\partial f}{\partial v}\cdot\frac{dv}{dx}$$

We write $df/dx$ because we vary just $x$ and let both $u$ and $v$ respond. Why can we add their effects? In our product example, the two changes also interact when we multiply the new values.

$$(u+\Delta u)(v+\Delta v)-uv=v\Delta u+u\Delta v+\Delta u\Delta v$$

The first two terms are the separate effects. To find the rate, divide each term by $\Delta x$. In the extra term, $\Delta u\cdot(\Delta v/\Delta x)$ tends to zero because $\Delta u$ shrinks to zero and $\Delta v/\Delta x$ stays at $1$.

### Routes that add up or cancel

The blue route gives $v\times2$ and the green route gives $u\times1$, so their sizes change with $x$.

| Input $x$ | $u$ | $v$ | Blue route | Green route | Total slope |
| --- | --- | --- | --- | --- | --- |
| $1$ | $2$ | $4$ | $8$ | $2$ | $10$ |
| $-1.5$ | $-3$ | $1.5$ | $3$ | $-3$ | $0$ |
| $-2$ | $-4$ | $1$ | $2$ | $-4$ | $-2$ |

The routes can reinforce each other, cancel, or give a negative total.

Don't stop after one route. The product $\frac{\partial f}{\partial u}\cdot\frac{du}{dx}$ looks like a complete chain rule, but it holds $v$ fixed, and nudging $x$ moves $v$ too. Leaving out the green route would give $8$ instead of $10$.

**Worked example**

Let's find $\frac{df}{dx}$ for $f=uv$ with $u=x^2$ and $v=3x+1$, at $x=2$, by adding the two routes.

1. **Find the in-between values and their rates.** Each route needs the values of $u$ and $v$ and how fast each one moves.
   $$\begin{aligned}u&=2^2=4 &&\text{first value}\\v&=3(2)+1=7 &&\text{second value}\\\frac{du}{dx}&=2x=4 &&\text{first rate at }x=2\\\frac{dv}{dx}&=3 &&\text{second rate}\end{aligned}$$

2. **Multiply along the route through $u$.** Holding $v$ fixed, $\frac{\partial f}{\partial u}=v=7$.
   $$\frac{\partial f}{\partial u}\cdot\frac{du}{dx}=7\times4=28$$

3. **Multiply along the route through $v$.** Holding $u$ fixed, $\frac{\partial f}{\partial v}=u=4$.
   $$\frac{\partial f}{\partial v}\cdot\frac{dv}{dx}=4\times3=12$$

4. **Add the routes.** Nudging $x$ moves $u$ and $v$ at once, so both effects count.
   $$\frac{df}{dx}=28+12=40$$

5. **Check by substituting first.** Writing $f$ in terms of $x$ alone gives a polynomial we can differentiate with the power rule.
   $$\begin{aligned}f&=x^2(3x+1) &&\text{put in the formulas for }u\text{ and }v\\&=3x^3+x^2 &&\text{expand the brackets}\\f'(x)&=9x^2+2x &&\text{differentiate each term}\\f'(2)&=9\times2^2+2\times2=40 &&\text{evaluate at }x=2\end{aligned}$$

Both ways give $40$. Think back to the house-price example. If we add separate calculations for floor area, location and condition, writing one formula for the loss means fitting all three calculations inside the squared gap. The route method lets us keep the steps separate and use the rate from each one as it stands.

**Problem 1**

The output $f$ depends on $u$ and $v$, and both $u$ and $v$ depend on $x$. How do you find $df/dx$?

- Add all four rates together.
- Multiply the rates along each route, then add the routes.
- Use only the route through $u$, because $u$ comes first.
- Multiply all four rates together.

**Problem 2**

In the worked example for $f=uv$, why add the route through $v$ instead of stopping at $28$?

- The route through $v$ is a check that should give the same $28$.
- Nudging $x$ also moves $v$, and $\partial f/\partial u$ holds $v$ fixed, so $28$ misses that effect.
- Because $v$ is bigger than $u$.
- To average the two routes.

## Key takeaways

- Along a chain of steps, the rates multiply: if $y$ depends on $u$ and $u$ depends on $x$, then $\frac{dy}{dx}=\frac{dy}{du}\cdot\frac{du}{dx}$.
- To differentiate a formula inside a formula, take the outer rate at the inner value and multiply by the inner rate: $(f\circ g)'(x)=f'(g(x))\cdot g'(x)$.
- When an input reaches the output by more than one route, multiply the rates along each route and add the routes: $\frac{df}{dx}=\frac{\partial f}{\partial u}\cdot\frac{du}{dx}+\frac{\partial f}{\partial v}\cdot\frac{dv}{dx}$.

**Next:** You'll draw longer calculations as diagrams of values and arrows, like the one in the last step, and use them to follow every route in the chain rule.

---

# What a learner starting Chain rule (chain-rule) has been taught

## Required topics (hard prerequisites, direct or through a chain), prerequisites first

### Derivatives (derivatives)
Derivative as local slope / rate of change; basic rules.
- **Find the slope at one point**: Comparing two positions tells us the average speed between them. Shortening the time between them brings that average closer to the speed right now. The derivative gives that instant's speed, which is the slope at one point on the graph.
- **Find slopes of powers and sums**: To find the slope of a power of x, bring the power down in front and lower the power by one. A number multiplying a term stays, while a number added on its own contributes no slope. These rules let us find a sum's slope one term at a time. Smooth interior tops and bottoms have zero slope.
- **Find slopes of exponentials and logarithms**: An exponential puts the input in the power of a fixed number. One special exponential has a slope equal to its height. Its reverse is the natural logarithm, whose slope is one divided by its input. Logarithms turn products into sums and let us change the base.
- **Find slopes of products and fractions**: When two changing quantities are multiplied, either one's change affects the result. The product rule adds those two effects to find the slope. Rearranging that rule gives a similar rule for the slope of a fraction.

### Partial derivatives (partial-derivatives)
Derivatives of multivariable functions with respect to one variable.
- **Change one input at a time**: A function with several inputs can rise differently in each direction. Holding the other inputs fixed leaves one direction to measure. That direction's slope is called a partial derivative, and each input has its own.
- **Work out a partial derivative**: To find one input's slope, treat every other input as a fixed number. A fixed input that multiplies the changing one stays in the answer as a number. A term without the changing input has no slope, so it drops out. The usual derivative rules then give a slope formula we can use at any point.
- **Find the slopes of a model's error**: A prediction model has adjustable numbers, and training changes them to reduce its error. The recorded data stay fixed while we measure each adjustable number's effect. The partial derivatives say how fast the error changes as we raise each number, so we know which way to move it.

## Notation and ideas already taught
- limit notation (introduced by derivatives)
- e powers (introduced by derivatives)
- ln (introduced by derivatives)
- ∂ partial derivative (introduced by partial-derivatives)
- Log product, quotient and reciprocal rules (introduced by derivatives)
- Change of log base (introduced by derivatives)
- df/dx notation (introduced by derivatives)
- Solve f'(x)=0 for a top or bottom (introduced by derivatives)
- Natural log and exponential inverses (introduced by derivatives)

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
- ∇ gradient (introduced by gradients)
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
- P(A) event-probability notation (introduced by probability-basics)
- one-hot vector $u_i$ (introduced by embeddings)
- one-hot token matrix $U$ (introduced by embeddings)
- cosine similarity (introduced by dot-product)
- scalar projection (introduced by dot-product)
- normal curve (introduced by descriptive-statistics)
- exact confidence interval (introduced by descriptive-statistics)
- joint probability (introduced by probability-basics)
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
- P(A and B)=P(A)P(B) (introduced by probability-basics)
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
- Average weighted by outcome probability (introduced by probability-basics, regularization)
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
