# Dot product and cosine similarity

## Recap

- **Vectors and vector operations:** A vector is an ordered list of numbers called components, drawn as an arrow. By Pythagoras' rule, a vector $x$ has length $\|x\|$, the square root of the sum of its squared components, so $\|(3,4)\|=5$.

### What is the dot product?

The dot product is a way of multiplying two vectors that gives a single number. You multiply the matching components and add the results up.

A program can estimate a house's price by multiplying each measurement by its price per unit and adding the results. The dot product also helps compare directions. A search program can count the same words in a search phrase and a document, write each list of counts as a vector, and compare their directions.

## 1. Multiply matching numbers and add

**In short**

- Put the same categories in the same order in both vectors.
- For a quiz, pair each answer count with the points for that kind of answer.
- Multiply each pair and add the products to get the dot product.

### The general rule

The **dot product** of two vectors with the same number of components is the sum of the products of components in the same position. For vectors $a$ and $b$ with $n$ components each, we write it $a\cdot b$.

$$a\cdot b=a_1b_1+a_2b_2+\dots+a_nb_n=\sum_{i=1}^{n}a_ib_i.$$

Here $a_1$ is $a$'s first component, $a_1b_1$ means $a_1$ times $b_1$, and $\sum$ adds one such product for each position $i$, from 1 to $n$.

### Scoring a quiz

Let's use the rule to score a quiz. The quiz gives 3 points for a correct answer, 0 for a skipped question, and takes 1 point away for a wrong answer. A student gets 6 correct, skips 2 and gets 2 wrong.

We can write both lists as vectors, keeping the same order in each: correct, skipped, wrong. So the counts are $c=(6,2,2)$ and the points are $p=(3,0,-1)$. In the picture, each count sits above its points. A count times its points is what that kind of answer adds to the score, and adding those three amounts gives the score.

Quiz counts c = (6, 2, 2) for correct, skipped and wrong answers sit above their points p = (3, 0, −1). The three contributions to add are 6 × 3, 2 × 0 and 2 × (−1)

Be careful with the shortcut of adding each list first and multiplying the totals. Watch what happens when we expand those brackets.
$$
\begin{aligned}
(6+2+2)(3+0-1)&=6(3+0-1)+2(3+0-1)+2(3+0-1)\\
&=6\times2+2\times2+2\times2\\
&=20
\end{aligned}
$$
In the first term, the six correct answers get multiplied by all three point amounts. The dot product pairs those answers with just the three points for a correct answer.

### Weights

A **weighted sum** multiplies each input by its own number, called its **weight**, then adds the products. That's a dot product of the input vector and the weight vector. A weight tells us how much the total changes when its input goes up by one. On the quiz, one extra correct answer adds three points and one extra wrong answer takes away a point. An extra skip changes nothing.

A price **model** is a rule that uses measurements about a house to make a **prediction**, an estimate of what it will sell for. The person building the model chooses the units and can use past sales to find weights that give estimates close to actual prices.

**Worked example**

Let's finish the quiz calculation from the diagram, then use a weighted sum to estimate a house price.

1. **Multiply the correct answers by their points.** The first components belong together, because both are about correct answers.
   $$6\times3=18$$

2. **Multiply the skips by their points.** The second components are both about skipped questions.
   $$2\times0=0$$

3. **Multiply the wrong answers by their points.** The weight is negative, so this contribution takes points away.
   $$2\times(-1)=-2$$

4. **Add the three contributions.** Each one is already in points, so they add up to one score.
   $$c\cdot p=18+0+(-2)=16$$

The student scores 16. Let's use the same rule for a house with 120 square metres of floor area, 3 bedrooms and an age of 20 years.

5. **Write the measurements in the model's units.** We'll use tens of square metres to keep the area number small. We divide 120 by 10 to get the first component; the others are bedrooms and years.
   $$x=(120/10,3,20)=(12,3,20)$$

6. **Multiply by the weights and add.** We'll use example weights $w=(25,10,-1)$. In order, those are thousands of pounds per ten square metres, per bedroom and per year of age.
   $$
   \begin{aligned}
   w\cdot x&=25\times12+10\times3+(-1)\times20 &&\text{pair measurements with weights}\\
   &=300+30-20 &&\text{multiply each pair}\\
   &=310 &&\text{add the contributions}
   \end{aligned}
   $$

The model estimates £310,000.

**Problem 1**

What does the dot product of two vectors do?

- It compares two directions after dividing out both vector lengths.
- It multiplies matching components but leaves each product as a separate output component.
- It multiplies matching components and adds their products into one number.
- It adds components in matching positions and keeps the result as a vector.

**Problem 2**

In the worked example, the quiz contributions were $18$, $0$ and $-2$. Why can they be added into one score?

- Each count was multiplied by points per answer, so every contribution is in points.
- The three counts add up to 10 questions, so the contributions must add up too.
- Adding the contributions makes each kind of answer count equally in the score.
- All three counts were whole numbers, so their products can always be added.

## 2. How the dot product measures direction

**In short**

- Draw both vectors from the same point and extend the second, which must have a direction, into a line.
- Drop from the first vector's tip to the line at a right angle.
- Measure from the start to the landing point, using a minus sign on the side opposite the second vector.
- Multiply by the second vector's length.

### How far one vector goes along another

The **scalar projection** of $a$ onto a non-zero vector $b$ is a distance with a sign. Draw both vectors from the origin and extend $b$ in both directions. From $a$'s tip, drop a line that meets $b$'s line at a right angle. Measure from the origin to the landing point. The number is positive on $b$'s side of the origin, negative on the opposite side, and zero at the origin.

Think of that distance as the length of $a$'s shadow, with a sign to tell you which way it goes. Start with $b=(1,0)$, which points right and has length $1$. For $a=(a_1,a_2)$, the dot product reads off the horizontal component.

$$
\begin{aligned}
a\cdot b&=a_1\times1+a_2\times0 &&\text{pair matching components}\\
&=a_1+0 &&\text{multiply each pair}\\
&=a_1 &&\text{add the contributions}
\end{aligned}
$$

The orange bars show the shadows. The labels give their signed distances: $3$, $0$ and $-3$. The middle shadow has length zero and is drawn as a dot.

Three panels, each with the blue arrow b = (1,0) pointing right. The green arrow a = (3,4) goes 3 to the right, so a·b = 3. The green arrow a = (0,4) goes straight up, so a·b = 0. The green arrow a = (−3,4) goes 3 to the left, so a·b = −3. An orange bar under each shows how far a goes along b

### Why the length of the second vector matters

When $b$ has length $1$, turn the axes so $b$ points right. The horizontal component of $a$ is again its scalar projection. To see why the dot product stays the same, expand the squared length of $a-b$ and rearrange.

$$
\begin{aligned}
\|a-b\|^2&=\|a\|^2-2(a\cdot b)+\|b\|^2\\
a\cdot b&=\frac{\|a\|^2+\|b\|^2-\|a-b\|^2}{2}.
\end{aligned}
$$

Turning the axes preserves all three lengths.

Starting from length $1$, we multiply the second vector by $\|b\|$ to reach $b$'s actual length. This multiplies every product in the dot product by $\|b\|$ and leaves the shadow where it is. The rule works with any number of components and any non-zero $b$.

$$a\cdot b=(\text{scalar projection of }a\text{ onto }b)\times\|b\|.$$

The picture below shows a tilted pair, which the worked example checks.

The blue arrow b = (6,8), of length 10, and the green arrow a = (7,1), both from the origin. A dashed drop (4,−3) from the point (3,4) on b reaches the tip of a and meets b at a right angle. The orange shadow of a along b runs from the origin to (3,4), a length of 5

### What the sign tells us

The **angle** between non-zero vectors is the smallest turn that lines up their directions. Imagine rotating the three panels until the blue arrows point along $b$. The line perpendicular to $b$, meaning at right angles to it, still divides the two sides. At a right angle the tip drops onto the origin, giving zero. At smaller angles the tip lies on $b$'s side, giving a positive dot product; at larger angles it lies on the opposite side, giving a negative one.

Length can give a pair with a wider angle a higher dot product.
$$
\begin{aligned}
(3,4)\cdot(1,0)&=3 &&\text{the vectors point in different directions}\\
(1,0)\cdot(1,0)&=1 &&\text{both vectors point right}
\end{aligned}
$$

**Worked example**

Let's check the projection rule for $a=(7,1)$ and $b=(6,8)$. We'll use it to locate the shadow's endpoint, then check the corner at that point.

1. **Find the signed distance.** Divide the dot product by $b$'s length.
   $$
   \begin{aligned}
   a\cdot b &= 7\times6+1\times8=50 &&\text{find the dot product}\\
   \|b\| &= \sqrt{6^2+8^2}=10 &&\text{find the length}\\
   \text{scalar projection} &= 50/10=5 &&\text{divide}
   \end{aligned}
   $$

2. **Mark the predicted endpoint.** The distance is positive, so move along $b$. A distance of $5$ is half of $b$'s length.
   $$\tfrac{1}{2}\times(6,8)=(3,4)$$

3. **Check the right angle.** The drop from the endpoint to $a$'s tip is $(7,1)-(3,4)=(4,-3)$. Compare the squared lengths of the shadow and the drop with the squared length of $a$.

   $$
   \begin{aligned}
   \|(3,4)\|^2+\|(4,-3)\|^2&=(3^2+4^2)+(4^2+(-3)^2)=50 &&\text{shadow and drop}\\
   \|(7,1)\|^2&=7^2+1^2=50 &&\text{long side}
   \end{aligned}
   $$

If we joined sides of those two shorter lengths at a right angle, Pythagoras' rule would give the same third length. The three lengths fix the shape of a triangle, so this triangle has the same right angle. The drop lands at $(3,4)$, where the rule said it would.

**Problem 1**

What does the sign of a dot product tell you about two non-zero vectors?

- Positive means the angle is smaller than a right angle, zero means it is a right angle, and negative means it is larger.
- Positive means every component of both vectors is positive, and negative means one is not.
- Positive means the first vector is longer, and negative means it is shorter.
- Positive means their tips are far apart, and negative means they are close.

**Problem 2**

In the worked example, why is the projection of $a=(7,1)$ onto $b=(6,8)$ exactly 5?

- The drop from $(3,4)$ to $a$'s tip meets $b$'s line at a right angle, and $(3,4)$ is $5$ from the origin.
- An arrow's shadow on a line is always exactly as long as the arrow itself, and here that is $5$.
- The length of $b$ is $5$, and the shadow on a line always matches the length of the arrow along it.

## 3. Compare directions, ignoring length

**In short**

- A dot product depends on vector lengths as well as their directions.
- Dividing by both lengths removes that effect.
- The result scores how closely two vectors with non-zero length point the same way.

### A score for the angle

A **unit vector** has length $1$. The **cosine** of an angle $\theta$ ("theta"), written $\cos\theta$, is the scalar projection of a unit vector at that angle onto a unit vector pointing right. It's the horizontal component of the first unit vector. For any pair of unit vectors at that angle, turn the drawing until the second points right. This leaves both the angle and the scalar projection unchanged.

**Cosine similarity** is the cosine of the angle between two non-zero vectors. We can calculate it by dividing the dot product by the product of their lengths.

$$\text{cosine similarity}=\frac{a\cdot b}{\|a\|\,\|b\|}.$$

Doubling both lengths leaves the angle and cosine similarity unchanged. In the two panels, the dot product goes from 12 to 48.

Two panels with the same angle θ between the arrows. Left: a = (3,4) and b = (4,0), dot product 12, lengths 5 and 4, so the score is 12 ÷ 20 = 0.6. Right: a = (6,8) and b = (8,0), twice as long, dot product 48, lengths 10 and 8, so the score is 48 ÷ 80 = 0.6

### Why we divide by both lengths

To keep just the directions, divide each vector by its length before taking the dot product. This sets both lengths to $1$ without turning either vector. Try it on the left panel, where $a$ has length $5$ and $b$ has length $4$.
$$
\begin{aligned}
\left(\frac35,\frac45\right)\cdot\left(\frac44,\frac04\right)&=\frac35\times\frac44+\frac45\times\frac04 &&\text{pair the components}\\
&=\frac{3\times4+4\times0}{5\times4} &&\text{put both products over the same denominator}\\
&=\frac{12}{5\times4}=0.6 &&\text{get the score}
\end{aligned}
$$

Both lengths appear in the denominator. The projection rule gives the dot product of two unit vectors as their scalar projection times $1$, which is $\cos\theta$. The score ranges from $1$ for the same direction to $-1$ for opposite directions, with $0$ at a right angle.

Multiply the similarity by the two original lengths to recover the dot product.

$$a\cdot b=\|a\|\,\|b\|\cos\theta.$$

### Comparing word counts

Suppose a search program counts the words “red” and “apple”, in that order. The search phrase “red apple” gives $(1,1)$. A document with ten uses of each word gives $(10,10)$. Multiplying both counts by ten keeps their ratio and the vector's direction, so the score is $1$. A slight change in the ratio turns the vector a little and gives a score close to $1$.

### Limitations

The score leaves out how many times the words occur in total. If a document contains neither word, its count vector is $(0,0)$, the zero vector from the vectors lesson. It has no direction and its length is $0$, so cosine similarity would divide by zero.

**Worked example**

Let's find the cosine similarity of $a=(3,4)$ and $b=(4,3)$, then double $a$ and see whether the score changes.

1. **Multiply matching components and add.** The dot product goes on top of the fraction.
   $$a\cdot b=3\times4+4\times3=24$$

2. **Find the length of $a$.** The bottom of the fraction needs both lengths.
   $$\|a\|=\sqrt{3^2+4^2}=5$$

3. **Find the length of $b$.** Its components are $a$'s swapped round, so its length is also 5.
   $$\|b\|=\sqrt{4^2+3^2}=5$$

4. **Divide by the two lengths multiplied together.** This takes length out of the score.
   $$\frac{24}{5\times5}=0.96$$

5. **Double $a$ to $(6,8)$ and repeat.** If the score really ignores length, it shouldn't change.
   $$\frac{6\times4+8\times3}{10\times5}=\frac{48}{50}=0.96$$

A score of 0.96 is close to 1, so the vectors point nearly the same way. Doubling $a$ doubled the dot product, but it doubled $a$'s length too, so the score stayed the same.

**Problem 1**

What is cosine similarity?

- A score comparing vector lengths while ignoring the angle between them.
- The dot product of two vectors before dividing by their lengths.
- A number measuring one vector's straight-line length from the origin.
- A score comparing non-zero vector directions without rewarding their lengths.

**Problem 2**

In the worked example, why did doubling $a$ from $(3,4)$ to $(6,8)$ leave the cosine similarity at 0.96?

- Cosine similarity only uses $b$, and $b$ did not change in the example.
- The dot product and $a$'s length both doubled, so the factor of $2$ cancels in the fraction.
- Scores close to $1$ stay the same when an arrow gets longer, but other scores change.
- Doubling an arrow does not change its dot product with another arrow.

## Key takeaways

- The dot product multiplies the matching components of two vectors and adds up the products, $a\cdot b=\sum_{i=1}^{n}a_ib_i$. When one vector holds weights, it's a weighted sum, which is how a model combines its inputs.
- For any number of components and non-zero $b$, $a\cdot b$ is the scalar projection of $a$ onto $b$ times $b$'s length. When both vectors have a direction, their dot product is positive for an angle smaller than a right angle, zero at a right angle and negative for a larger angle.
- Cosine similarity, $\frac{a\cdot b}{\|a\|\,\|b\|}=\cos\theta$, compares the directions of two non-zero vectors whatever their lengths, from 1 for the same way to $-1$ for opposite ways.

**Next:** The matrices lesson does many dot products at once, for example predicting prices for a whole list of houses.

---

# What a learner starting Dot product and cosine similarity (dot-product) has been taught

## Required topics (hard prerequisites, direct or through a chain), prerequisites first

### Vectors and vector operations (vectors)
Vectors as lists of numbers and as arrows; addition, scaling, norms.
- **Write a move as numbers**: Write a move as how far to go right and how far to go up. Add matching entries to combine two moves. If you start at the fixed starting point, the total also tells you where you end up.
- **Scale and subtract vectors**: Multiplying every component by the same number scales a vector. A positive number keeps its direction, and a negative number reverses it. To move between two points, subtract the starting point's vector from the destination's.
- **Measure length and distance**: A vector's length is its straight-line distance from start to end. Multiply each component by itself and add the results. The square root, the number whose square is that sum, gives the length. Between two points, subtract their coordinates first, then measure that vector.

## Notation and ideas already taught
- ℝⁿ notation (introduced by vectors)
- Σ summation (introduced by vectors)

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
