# Vectors and vector operations

### What is a vector?

A vector in this lesson is an ordered list of numbers from the number line, including fractions and negative numbers. We can add two vectors with the same number of entries, or multiply every entry of a vector by the same number. That multiplication is called scaling.

To draw a cursor move, count two pixels right and one up from the starting point, then draw an arrow from start to finish. Two numbers describe the whole move in a fixed order. A model, such as a program that estimates house prices, can use that same idea to read a house's area and bedroom count from one list.

## 1. Write a move as numbers

**In short**

- Write a move as how far to go right and how far to go up.
- Add matching entries to combine two moves.
- If you start at the fixed starting point, the total also tells you where you end up.

### Two moves on a canvas

Let's follow a cursor from a fixed starting point called the **origin**. A point's **coordinates** say how far right and up it is from the origin. We write them in parentheses with a comma between them, so the origin is $(0,0)$.

The first move is $a=(1,3)$: one pixel right and three up, shown by the blue arrow. The second, $b=(2,1)$, is the green arrow that starts at the blue arrow's tip. The orange arrow shows the whole move from the origin to the final position.

A canvas grid with the origin at (0,0), positive horizontal coordinates to the right and positive vertical coordinates up. The blue arrow a = (1,3) goes 1 right and 3 up. The green arrow b = (2,1) starts at the tip of a. The orange arrow a + b = (3,4) goes straight from the origin to where the cursor ends

### Vectors and their components

We call a vector's entries its **components**. For a move, these are the horizontal and vertical offsets, or changes in position. Negative components tell us to go left or down.

The move $b$ goes two pixels right and one up wherever it starts. From the origin, it lands at the point $(2,1)$, so the same list can describe either the move or that position.

Order matters. $(2,5)$, $2$ pixels right and $5$ up, is a different place from $(5,2)$.

### Adding two moves

**Vector addition** adds matching components of two vectors with the same number of entries. For two moves, we add the rightward amounts and the upward amounts separately. Write $a_1$ and $a_2$ for the two components of $a$, and $b_1$ and $b_2$ for those of $b$.

$$a+b=(a_1+b_1,\;a_2+b_2).$$

On the canvas, that's drawing the second arrow from the tip of the first.

### Lists of measurements

A **feature vector** is a list of measurements of one thing. For a house with 120 square metres, three bedrooms and an age of 15 years, we write $(120,3,15)$. That list gives a model, such as a program that estimates prices, the numbers it needs for one house.

To write a vector of any size, call it $x$ and let $n$ count its entries. We write $x=(x_1,x_2,\ldots,x_n)$, where the dots mean the list continues up to entry $n$. If $i$ is a position in the list, $x_i$ is the entry there. The house vector has $n=3$ and $x_2=3$.

We call numbers from the number line **real numbers** and write $\mathbb R^n$ for all lists of exactly $n$ real numbers.

**Worked example**

Let's work out where the cursor ends up after the move $a=(1,3)$ and then the move $b=(2,1)$, in pixels right and up from the origin.

1. **Add the horizontal components.** The first components are both horizontal offsets, so they belong together.
   $$1+2=3$$

2. **Add the vertical components.** The second components are both vertical offsets.
   $$3+1=4$$

3. **Write the totals in the same order.** Horizontal comes first and vertical second, just as in $a$ and $b$.
   $$a+b=(1+2,\;3+1)=(3,4)$$

So the cursor ends up $3$ pixels right and $4$ pixels up from the origin, at the tip of the orange arrow.

**Problem 1**

What is a vector?

- An ordered list of numbers, where each position has its own meaning.
- A single number that measures how far something has moved in total.
- A list of numbers that must all be measured in exactly the same units.
- A collection of numbers whose order can change without changing its meaning.

**Problem 2**

In the worked example, the cursor moves $a=(1,3)$ and then $b=(2,1)$. Why does step 1 add $1+2$ rather than $1+3$?

- Vertical components can't be added, so only the horizontal components are combined.
- Adding $1+3$ would give the same end point, since numbers add in any order.
- The first and last numbers written down are always added, whatever they mean.
- The 1 and the 2 are both horizontal offsets, so their sum is the total right; the 3 is a vertical offset.

## 2. Scale and subtract vectors

**In short**

- Multiplying every component by the same number scales a vector.
- A positive number keeps its direction, and a negative number reverses it.
- To move between two points, subtract the starting point's vector from the destination's.

### Longer, shorter and backwards

We can now put moves together, but what if the cursor needs to go twice as far or go back the way it came? The last diagram drew $b=(2,1)$ as the second move. Here we draw it from the origin so we can compare moves from the same start. It still goes two pixels right and one up.

The dashed line runs through the origin and the tip of the green arrow $b$. The orange arrow, $(4,2)$, goes twice as far right and twice as far up, so it follows that line. The red arrow, $(-2,-1)$, follows it backwards. The grey dot, $(3,2)$, shows where adding $1$ to each component leads.

Arrows from the origin. The green arrow b = (2,1). The orange arrow 2b = (4,2) lies on the same dashed line and is twice as long. The red arrow minus b = (−2,−1) is the same length and points the opposite way. The grey dot (3,2), made by adding 1 to each component of b, lies off the line

### Scaling a vector

Multiplying a vector by a number is called **scaling**, and the number is a **scalar**. For a scalar $c$ and a vector $x$, $cx$, meaning $c$ times $x$, multiplies every component of $x$ by $c$.

$$cx=(cx_1,\;cx_2,\;\ldots,\;cx_n).$$

Let's see what different choices give us for $b$.
$$
\begin{aligned}
2b&=(4,2) &&\text{double the length, keeping the direction}\\
0.5b&=(1,0.5) &&\text{halve the length, keeping the direction}\\
-b&=(-2,-1) &&\text{reverse the direction, keeping the length}\\
0b&=(0,0) &&\text{make no move at all}
\end{aligned}
$$
The last result is the **zero vector**, which has no direction.

Be careful when adding $1$ to each component. At $2$ pixels up, the dashed line is $4$ pixels right, so the grey dot at $(3,2)$ is off the line. Multiplying by a positive number stretches or shrinks both parts of the move together, so it keeps the direction.

### Subtracting vectors

**Vector subtraction** adds the reverse of the vector we're taking away. Now use $b=(2,1)$ and $a=(1,3)$ as positions. To get from $b$ to $a$, we could undo the move $b$ to return to the origin, then take the move $a$. Reversing $b$ flips each sign, so adding $-b$ amounts to subtracting each component of $b$ from the matching one in $a$.

$$a-b=a+(-b).$$

The orange arrow below shows the result, $1$ pixel left and $2$ up.

Two arrows from the origin, the blue a = (1,3) and the green b = (2,1). The orange arrow a minus b = (−1,2) runs from the tip of b to the tip of a

For any destination $x$ and starting point $y$, the move is $x-y$. Drawing both positions from the origin makes it easy to see which tip the move starts from.

**Worked example**

Let's scale, reverse and subtract the cursor's moves $a=(1,3)$ and $b=(2,1)$, then check what the subtraction gave us.

1. **Double $b$.** Scaling by $2$ multiplies each component by $2$.
   $$2b=(2\times2,\;2\times1)=(4,2)$$

2. **Reverse $b$.** Reversing is scaling by $-1$, which flips both signs.
   $$-b=(-1\times2,\;-1\times1)=(-2,-1)$$

3. **Subtract $b$ from $a$.** We take each component of $b$ from the matching component of $a$.
   $$a-b=(1-2,\;3-1)=(-1,2)$$

4. **Check where the move $a-b$ leads.** Starting at the tip of $b$, the point $(2,1)$, we add the move and see where we land.
   $$b+(a-b)=(2-1,\;1+2)=(1,3)=a$$

We land on the tip of $a$, so $a-b$ really is the move from the point $(2,1)$ to the point $(1,3)$.

**Problem 1**

What does multiplying a vector by a scalar do?

- It multiplies every component of the vector by that same number.
- It turns the vector into a single number, its total length.
- It multiplies only the first component of the vector by that number.
- It adds that same number to every component of the vector.

**Problem 2**

In step 4 of the worked example, why does checking $b+(a-b)=a$ show what $a-b$ means?

- Starting at $b$'s tip and making the move $a-b$ lands on $a$'s tip, so it is the move from $b$ to $a$.
- It shows that $a-b$ is just $b$ reversed, the same arrow as $-b$ in step 2.
- It shows that $a-b$ equals $a$, so subtracting $b$ leaves the vector $a$ unchanged.
- It shows that $a-b$ is the move from $a$'s tip to $b$'s tip, read backwards.

## 3. Measure length and distance

**In short**

- A vector's length is its straight-line distance from start to end.
- Multiply each component by itself and add the results.
- The square root, the number whose square is that sum, gives the length.
- Between two points, subtract their coordinates first, then measure that vector.

### How far is the cursor from the origin?

The cursor ends at $(3,4)$. On the left, the dashed path goes three pixels right and then four up, for seven pixels in total. How long is the orange arrow that goes straight there?

The dashed sides meet at a square corner called a right angle. **Pythagoras' rule** says that in this kind of triangle, the shorter sides' squares add up to the longest side's square. Squaring a number means multiplying it by itself, so the straight-line length squared is $3^2+4^2=25$.

The **square root** is the nonnegative number whose square gives us the original number. Since $5\times5=25$, the length is $\sqrt{25}$, or five pixels.
Left: the orange arrow (3,4) from the origin is the longest side of a right-angled triangle with shorter sides 3 and 4, so its length is 5. Right: the points p = (1,1) and q = (4,5) are joined by the orange arrow q minus p = (3,4), so the distance between them is 5

### The length of any vector

A **norm** is a way to measure a vector's length. The **L2 norm** squares each component, adds the squares and takes the square root. Picture adding a vertical climb after moving across a floor. The climb and the floor move meet at a right angle, so Pythagoras' rule adds the climb's square to the floor move's squared length. We can repeat that idea for each extra component.

We write $\|x\|_2$ for the L2 norm of $x$. The symbol $\sum_{i=1}^{n}$ adds the expression after it for each entry number $i$ from $1$ to $n$.

$$\|x\|_2=\sqrt{\sum_{i=1}^{n}x_i^2}.$$

### The distance between two points

The **Euclidean distance** between two points is their ordinary straight-line distance. For a start $p$ and a destination $q$, it's the length of the move $q-p$. On the right, the cursor at $(1,1)$ moves to $(4,5)$, again three pixels right and four up. The orange arrow shows that five-pixel move.

### When different units distort distance

We can also use distance to compare house measurements. Say two houses differ by $50$ square metres and $2$ bedrooms. Squaring gives $2500$ for area and $4$ for bedrooms. Their sum is the squared distance, the number we take the square root of. The choice of units makes the area gap count much more.

We can divide each measurement by a typical gap for that measurement. If we choose $100$ square metres and $2$ bedrooms, the same gaps become half a typical area gap and one typical bedroom gap. Now they are counted in comparable units.

**Worked example**

Let's find how far the cursor at $(3,4)$ is from the origin, and then the distance between the cursor at $p=(1,1)$ and the target pixel at $q=(4,5)$.

1. **Square each component.** Pythagoras' rule works with the squares of the two sides.
   $$3^2=9,\qquad 4^2=16$$

2. **Add the squares.** Their sum is the square of the straight-line length.
   $$9+16=25$$

3. **Take the square root.** This undoes the squaring and gives a length in pixels.
   $$\|(3,4)\|_2=\sqrt{25}=5$$

4. **Find the move between the two points.** The distance between points is the length of the move that joins them, so we subtract first.
   $$q-p=(4-1,\;5-1)=(3,4)$$

5. **Measure that move.** It's the same move as before, so it has the same length.
   $$\|q-p\|_2=\sqrt{3^2+4^2}=5$$

So the cursor is $5$ pixels from the origin, and the target pixel is $5$ pixels from $p$.

**Problem 1**

What is the L2 norm of a vector?

- The sum of its components, keeping each one's sign.
- The square root of the sum of its squared components.
- The largest of its components, ignoring the sign.
- The sum of its components' sizes, ignoring signs.

**Problem 2**

In step 4 of the worked example, why subtract $p$ from $q$ before measuring a length?

- Subtracting moves both points so $p$ is at the origin, which changes the distance.
- Subtracting makes every component positive, which the square root needs.
- The length of $q$ alone is the distance; subtracting $p$ just makes it simpler.
- $q-p$ is the move from $p$ to $q$, and the distance is the length of that move.

## Key takeaways

- A vector is an ordered list of numbers, called components, whose positions give them their meaning. It can stand for a point, a move or a list of measurements, and we add two vectors by adding matching components.
- Scaling a vector by a number $c$ multiplies every component by $c$. Multiplying by zero gives the zero vector. Subtracting adds the reversed vector, so $x-y$ gives the move from point $y$ to point $x$.
- A vector's length is $\|x\|_2=\sqrt{\sum_{i=1}^{n}x_i^2}$, and the distance between two points $p$ and $q$ is $\|q-p\|_2$.
- To compare measurements with very different numerical ranges, divide each measurement by its own typical gap before finding distances.

**Next:** The dot-product lesson shows how multiplying matching components and adding the products can combine several measurements into one prediction, such as a house price.

---

# What a learner starting Vectors and vector operations (vectors) has been taught

## Required topics (hard prerequisites, direct or through a chain), prerequisites first

## Notation and ideas already taught

## Soft links (helpful background, NOT guaranteed; anything only taught here counts as untaught)

## Not yet taught at this point
- Python's random.seed (introduced by q-learning)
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
- Log product, quotient and reciprocal rules (introduced by derivatives)
- Change of log base (introduced by derivatives)
- df/dx notation (introduced by derivatives)
- Solve f'(x)=0 for a top or bottom (introduced by derivatives)
- Zero gradient at a minimum or maximum (introduced by gradients)
- P(A and B)=P(A)P(B) (introduced by probability-basics)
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
