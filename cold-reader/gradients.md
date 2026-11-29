# Gradient vectors

## Recap

- **Partial derivatives:** A partial derivative measures the slope when one input changes and the others stay fixed. For $f(x,y)$, $\partial f/\partial x$ is the slope along the $x$ direction.
- **Vectors and vector operations:** A vector keeps its components in order. Its length is the square root of the sum of squared components. Dividing a nonzero vector by its length gives a unit vector, a vector of length $1$.
- **Dot product and cosine similarity:** The dot product multiplies matching components and adds them. It also equals the product of the vectors' lengths and the cosine of their angle, so it measures how much they point the same way.

### What is a gradient?

A gradient is a vector of partial derivatives, one slope for each input. It helps estimate the output change when several inputs make small moves together.

A house-price model might add a base price to a price per square metre times the area. Those two adjustable numbers are its parameters. A loss function measures how far the model's predictions are from the sale prices. Imagine a map where each location is a choice of those two parameters, and the height there is the loss. Training the model means looking for lower ground. We'll practise finding which way to go on a bowl, where the height is easy to calculate.

## 1. Collect one slope per input

**In short**

- Each input has its own slope when the others stay fixed.
- Keeping those slopes in input order makes a vector called the gradient.
- The gradient describes how the output responds to changes in each input at that point.

### One vector for all the slopes

The **gradient** is the vector of partial derivatives, one per input in input order. We write $\nabla f$, read “gradient of f”, with $\nabla$ called nabla. If there are $n$ inputs, we name them $x_1,\ldots,x_n$. The small number tells us which input we mean, and the dots stand for the inputs in between.

$$\nabla f=\left(\frac{\partial f}{\partial x_1},\ldots,\frac{\partial f}{\partial x_n}\right).$$

Writing $\nabla f(P)$ means finding each of those slopes at the same point $P$.

### Picture the slopes on a bowl

Imagine $f(x,y)=x^2+2y^2$ as the height above each point $(x,y)$. The lowest height is zero at $(0,0)$ because both terms are squares with positive coefficients. Moving away from the bottom makes at least one term bigger, which gives us a bowl.

A **contour map** shows the bowl from above. A ring joins points at the same height. Move the same distance from the bottom along each axis. Along $y$ you reach twice the height because $2y^2$ has the extra factor of $2$. So you reach any given height sooner along $y$, and the ring extends farther along $x$. In the worked example, we'll draw the ring through $P=(1.5,1)$ and show both slopes there.

**Worked example**

Let's find the gradient of our bowl $f(x,y)=x^2+2y^2$ at $P=(1.5,1)$.

1. **Find the x slope.** Hold $y$ fixed, so its term is constant and disappears when differentiating.
   $$\begin{aligned}\frac{\partial f}{\partial x}&=2x &&\text{differentiate in }x\\\frac{\partial f}{\partial x}(P)&=2(1.5)=3 &&\text{substitute }P\end{aligned}$$

2. **Find the y slope.** Hold $x$ fixed and differentiate the squared $y$ term.
   $$\begin{aligned}\frac{\partial f}{\partial y}&=4y &&\text{differentiate in }y\\\frac{\partial f}{\partial y}(P)&=4(1)=4 &&\text{substitute }P\end{aligned}$$

3. **Keep the slopes in order.** The inputs are listed as $x$, then $y$, so their slopes go in that order too.
   $$\nabla f(P)=(3,4).$$

The ring in the map passes through $P$ at height $4.25$. The grey arrows start at $P$ to show where we measured the slopes. Read their lengths on the same slope scale: the horizontal arrow is $3$ units long and the vertical arrow is $4$. The blue gradient combines them into one arrow with both components.

The ring joins points at height 4.25. At P, each grey arrow shows the slope along its axis: 3 along x and 4 along y. The blue gradient combines those slopes into (3,4).

Where we measure matters. On the $x$ axis at $(1.5,0)$, only the $x$ slope is nonzero, so the gradient is $(3,0)$. At the bottom, both slopes are zero and the gradient is $(0,0)$.

Be careful when combining the slopes. Adding $3$ and $4$ as numbers gives $7$ and loses which slope belongs to which input.

**Problem 1**

At a point, what does the gradient contain?

- The function's height at that point, written as one number.
- One number equal to the sum of all partial derivatives.
- One partial derivative for each input, in input order.
- The coordinates of the nearest minimum of the function.

**Problem 2**

In the worked example, why keep the slopes as $(3,4)$ instead of adding them to get $7$?

- The entries measure the x-slope at different steps; adding them combines both changes.
- The $3$ is the x-slope and $4$ is the y-slope; the order keeps each slope tied to its input.
- The $3$ and $4$ are the coordinates of $P$; adding them gives the bowl's height there.
- A gradient is one total slope, so adding $3$ and $4$ gives its rate regardless of direction.

## 2. Find the slope in a chosen direction

**In short**

- A chosen direction can change several inputs together.
- The dot product multiplies each input's slope by how much that input changes in one unit of travel, then adds the results.
- The total is the slope in that direction.

### Walk along x first

The **directional derivative** is the slope at a point in a chosen direction, measured per unit distance. At $P$, the gradient $(3,4)$ gives slope $3$ along $x$. What if we want to walk in a direction that changes both inputs?

At P=(1.5,1), the blue arrow represents the gradient (3,4). The orange arrow points along the unit direction u=(1,0). The dashed blue arrow shows the horizontal component 3, so the slope along x is 3.

### Find the slope from a short walk

We walk on the map of input pairs $(x,y)$. A unit vector $\mathbf u=(u_x,u_y)$ gives the changes in $x$ and $y$ for one unit of travel. If we walk $0.1$ along $(1,0)$, then $x$ increases by $0.1$ and $y$ stays fixed.

For any distance $h$, the changes are $\Delta x=hu_x$ and $\Delta y=hu_y$. The step is the pair $\delta=(\Delta x,\Delta y)=h\mathbf u$. The height change $\Delta f$ is new height minus old height.

$$\begin{aligned}
\Delta f&=(1.5+\Delta x)^2+2(1+\Delta y)^2-4.25\\
&=[3\Delta x+(\Delta x)^2]+[4\Delta y+2(\Delta y)^2]\\
&=3hu_x+4hu_y+h^2(u_x^2+2u_y^2).
\end{aligned}$$

We expand the squares, cancel the old height, and substitute the input changes. Dividing by the distance gives the average slope.

$$\frac{\Delta f}{h}=3u_x+4u_y+h(u_x^2+2u_y^2).$$

As $h$ approaches zero, the last term vanishes. The slope $D_{\mathbf u}f(P)$ is then $3u_x+4u_y$, the dot product of the gradient $(3,4)$ and the direction $\mathbf u$.

$$D_{\mathbf u}f(P)=\nabla f(P)\cdot\mathbf u.$$

### See how the slope changes with direction

Let's see how the slope changes as we turn. Dividing the gradient by its length $5$ gives the unit vector $(0.6,0.8)$. The vector $(0.8,-0.6)$ has the same length, and its dot product with the gradient is zero, so it's perpendicular.

| Unit direction | Slope |
| --- | --- |
| $(1,0)$ | $3(1)+4(0)=3$ |
| $(0.6,0.8)$ | $3(0.6)+4(0.8)=5$ |
| $(0.8,-0.6)$ | $3(0.8)+4(-0.6)=0$ |

### Estimate a small change

We can estimate the height change by multiplying the starting slope by the distance. Since $h$ multiplies both terms in the dot product, we can also put it into both components of the direction, giving the step $\delta$.

$$\Delta f\approx hD_{\mathbf u}f(P)=\nabla f(P)\cdot\delta.$$

We read $\approx$ as “is approximately equal to.” This **first-order estimate** doubles if we double the step. At a **differentiable** point, the estimate's error divided by the step length approaches zero as the step shrinks, even if its direction changes. At such points the dot-product rule applies in every direction.

Be careful with the perpendicular walk in the table. Its slope starts at zero, but the squared term in the exact height change makes the bowl rise as we continue straight.

**Worked example**

Let's estimate the height after walking distance $h=0.1$ from $P=(1.5,1)$ in direction $\mathbf u=(0.6,0.8)$, using the gradient $(3,4)$.

1. **Check the direction length.** The double bars mean straight-line length, also called Euclidean length. With length one, the direction describes one unit of travel.
   $$\|\mathbf u\|=\sqrt{0.6^2+0.8^2}=1.$$

2. **Find both input changes.** Multiplying by the distance tells us how much we change each coordinate.
   $$\delta=0.1(0.6,0.8)=(0.06,0.08).$$

3. **Estimate the new height.** The dot product weights each coordinate change by its starting slope. Then we add the estimated rise to the starting height.
   $$\begin{aligned}
   \nabla f(P)\cdot\delta&=3(0.06)+4(0.08)=0.5 &&\text{estimate the rise}\\
   f(P+\delta)&\approx4.25+0.5=4.75 &&\text{add to the starting height.}
   \end{aligned}$$

4. **Check the estimate.** Adding the step to the starting point gives the endpoint $(1.56,1.08)$. Substitute it into the bowl's formula to find the true height.
   $$f(1.56,1.08)=1.56^2+2(1.08)^2=4.7664.$$

The estimate is low by $0.0164$, exactly the squared terms $(0.06)^2+2(0.08)^2$ that we left out.

**Problem 1**

If you know the gradient and choose a unit direction, how do you find the slope in that direction?

- Add the gradient's components and use that total as the slope.
- Take the dot product of the gradient and the chosen direction.
- Use the gradient's length for every possible direction.
- Read the function value at the starting point as the slope.

**Problem 2**

In the worked example, why does the dot product give one number for a chosen direction, and why must $\mathbf u$ have length 1?

- It measures distance walked; unit length turns that distance into the function's slope.
- It selects the largest gradient component; unit length makes that selected component a per-unit slope.
- It returns the gradient's length in every direction; unit length removes any scaling from the angle.
- It adds each gradient component's contribution along $\mathbf u$; unit length makes the result change per unit distance.

## 3. Choose the steepest way downhill

**In short**

- We compare directions using moves of equal length.
- At a differentiable point with a nonzero gradient, the slope is largest along the gradient and smallest in the opposite direction.
- At a differentiable point with zero gradient, the starting slope is zero in every direction.
- When the gradient is nonzero, heading opposite to it gives the steepest way down from here.

### Compare walks of equal length

The **steepest-descent direction** is the one with the most negative slope at a point. Let's see which unit direction gives that slope.

At $P$, the blue arrow points along the gradient $(3,4)$. The orange arrows point opposite and perpendicular to it. The dashed red arrow points to the bottom.

The ring joins points at height 4.25 and passes through P=(1.5,1). Three arrows of length one point along the gradient, opposite it and perpendicular to it. The blue uphill direction has slope 5, and the orange downhill and perpendicular directions have slopes minus 5 and zero. The dashed red arrow points directly to the bottom at (0,0), allowing comparison with the orange downhill arrow.

### The angle between our direction and the gradient

For a nonzero gradient, let $\theta$ be the angle between the gradient and unit direction $\mathbf u$. The double bars in $\|\nabla f(P)\|$ and $\|\mathbf u\|$ give the two lengths. The angle form of the dot product multiplies them and the cosine of the angle.

$$\begin{aligned}D_{\mathbf u}f(P)&=\|\nabla f(P)\|\|\mathbf u\|\cos\theta &&\text{use the angle form}\\&=\|\nabla f(P)\|\cos\theta &&\text{the direction has length one}\end{aligned}$$

The cosine ranges from $-1$ to $1$. So the largest slope occurs along the gradient, and the smallest occurs along its negative.

| Direction | Angle | Slope |
| --- | --- | --- |
| Along the gradient | $0^\circ$ | $5$ |
| Perpendicular | $90^\circ$ | $0$ |
| Opposite the gradient | $180^\circ$ | $-5$ |

Dividing the negative gradient by its length gives the downhill unit vector.

### What if every starting slope is zero?

At a differentiable point, the slope is the dot product of the gradient and the unit direction. If the gradient is zero, every starting slope is zero.

An **interior point** is somewhere you can take a short step in any direction. If the function is differentiable there and its gradient is nonzero, you can step downhill to a lower value. That rules out a minimum, which has no lower value nearby. An uphill step rules out a maximum for the same reason. So at a differentiable interior minimum or maximum, the gradient is zero.

### Where does the downhill arrow lead?

Let's compare the downhill unit vector with the red arrow to the bottom.
$$\begin{aligned}-\nabla f(P)&=(-3,-4) &&\text{reverse the gradient}\\-\nabla f(P)/5&=(-0.6,-0.8) &&\text{divide by its length}\\(0,0)-P&=(-1.5,-1) &&\text{subtract to find the red direction}\end{aligned}$$
The orange arrow leans more toward negative $y$, and the red arrow leans more toward negative $x$. The steepest drop can lead off that direct route, so we recalculate the gradient after each step.

**Worked example**

Let's find the steepest downhill unit direction at $P$, where the gradient is $(3,4)$, and compare the three directions in the picture.

1. **Find the gradient's length.** The cosine cannot exceed one, so the angle formula makes this length the largest possible uphill slope.
   $$\|\nabla f(P)\|=\sqrt{3^2+4^2}=5.$$

2. **Make an uphill unit vector.** Dividing by length preserves direction while making the length one.
   $$\frac{\nabla f(P)}{\|\nabla f(P)\|}=(0.6,0.8).$$

3. **Reverse it for downhill.** The opposite direction gives the smallest dot product.
   $$\mathbf u=-\frac{\nabla f(P)}{\|\nabla f(P)\|}=(-0.6,-0.8).$$

4. **Compare the slopes.** The cosine is $1$ along the gradient, $-1$ opposite and $0$ perpendicular.
   $$\begin{aligned}5\cos0^\circ&=5 &&\text{along the gradient}\\5\cos180^\circ&=-5 &&\text{opposite the gradient}\\5\cos90^\circ&=0 &&\text{perpendicular to it}\end{aligned}$$

For each unit of distance, the starting slope is lowest when we head opposite the gradient.

**Problem 1**

Among unit directions, what does steepest descent mean?

- The direction that lowers the function fastest nearby.
- The direction in which the gradient's length grows fastest.
- The direction that reaches the lowest point in one step.
- The direction that changes the greatest number of inputs.

**Problem 2**

In the worked example, why does the gradient direction give slope 5, the opposite direction slope -5, and a perpendicular direction slope 0?

- The gradient has length $5$ in every direction, so all three slopes should have magnitude $5$.
- The opposite vector has length $-1$ and the perpendicular vector length $0$, scaling the gradient.
- The signs of the direction's coordinates alone determine the three slopes, regardless of the angle.
- For unit $\mathbf u$, the slope is $5\cos\theta$: the cosines are $1$ along, $-1$ opposite, and $0$ perpendicular.

## Key takeaways

- At a point $P$, the gradient $\nabla f(P)$ collects one partial derivative per input, in input order.
- If $f$ is differentiable at $P$, the slope in a unit direction $\mathbf u$ is $\nabla f(P)\cdot\mathbf u$. For a small input change $\delta$ from $P$, the output change is approximately $\nabla f(P)\cdot\delta$.
- At a differentiable point, a nonzero gradient points steepest uphill and its negative points steepest downhill. A zero gradient gives zero starting slope in every direction.

**Next:** Gradient descent uses the same downhill steps to train a model. We treat the model's loss as the height and its parameters as the inputs to adjust.

---

# What a learner starting Gradient vectors (gradients) has been taught

## Required topics (hard prerequisites, direct or through a chain), prerequisites first

### Vectors and vector operations (vectors)
Vectors as lists of numbers and as arrows; addition, scaling, norms.
- **Write a move as numbers**: Write a move as how far to go right and how far to go up. Add matching entries to combine two moves. If you start at the fixed starting point, the total also tells you where you end up.
- **Scale and subtract vectors**: Multiplying every component by the same number scales a vector. A positive number keeps its direction, and a negative number reverses it. To move between two points, subtract the starting point's vector from the destination's.
- **Measure length and distance**: A vector's length is its straight-line distance from start to end. Multiply each component by itself and add the results. The square root, the number whose square is that sum, gives the length. Between two points, subtract their coordinates first, then measure that vector.

### Dot product and cosine similarity (dot-product)
Dot product as weighted sum and as projection; cosine similarity.
- **Multiply matching numbers and add**: Put the same categories in the same order in both vectors. For a quiz, pair each answer count with the points for that kind of answer. Multiply each pair and add the products to get the dot product.
- **How the dot product measures direction**: Draw both vectors from the same point and extend the second, which must have a direction, into a line. Drop from the first vector's tip to the line at a right angle. Measure from the start to the landing point, using a minus sign on the side opposite the second vector. Multiply by the second vector's length.
- **Compare directions, ignoring length**: A dot product depends on vector lengths as well as their directions. Dividing by both lengths removes that effect. The result scores how closely two vectors with non-zero length point the same way.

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
- ℝⁿ notation (introduced by vectors)
- Σ summation (introduced by vectors)
- limit notation (introduced by derivatives)
- e powers (introduced by derivatives)
- ln (introduced by derivatives)
- ∂ partial derivative (introduced by partial-derivatives)
- cosine similarity (introduced by dot-product)
- scalar projection (introduced by dot-product)
- Log product, quotient and reciprocal rules (introduced by derivatives)
- Change of log base (introduced by derivatives)
- df/dx notation (introduced by derivatives)
- Solve f'(x)=0 for a top or bottom (introduced by derivatives)
- Natural log and exponential inverses (introduced by derivatives)

## Soft links (helpful background, NOT guaranteed; anything only taught here counts as untaught)

## Not yet taught at this point
- Python's random.seed (introduced by q-learning)
- transpose ⊤ / .T (introduced by matrices)
- matrix notation (introduced by matrices)
- ones vector 𝟏 (introduced by linear-regression)
- determinant notation (introduced by determinants)
- quadratic discriminant (introduced by eigen-svd)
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
- P(A) event-probability notation (introduced by probability-basics)
- one-hot vector $u_i$ (introduced by embeddings)
- one-hot token matrix $U$ (introduced by embeddings)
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
