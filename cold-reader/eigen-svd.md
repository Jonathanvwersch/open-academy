# Eigenvalues, eigenvectors and SVD

## Recap

- **Matrices and matrix-vector multiplication:** To multiply a matrix by a vector, take the dot product of each row with the vector. Each dot product gives one entry of the output.
- **Orthogonality and projections:** A square matrix with perpendicular unit columns is orthogonal. It preserves lengths and angles, and its transpose undoes what it does.

### What is a matrix doing to a vector?

An eigenvector of a square matrix is a nonzero vector whose output stays on its line through the origin. The multiplier that takes the vector to its output is its eigenvalue.

The singular value decomposition, or SVD, writes a matrix as three factors that reproduce its output for every input. In two dimensions, the first lines up chosen input directions with the axes. The next stretches along those axes, and the last points the results along their output directions. The stretches tell us which unit inputs produce the longest outputs. Keeping just the biggest stretches can save storage; we measure the largest output gap over unit inputs. A similar idea helps adapt language models, whose learned numbers are stored in matrices.

## 1. Find directions a matrix only stretches

**In short**

- An eigenvector is a nonzero vector whose output lies on the same line.
- Its eigenvalue is the multiplier that gives that output.
- A negative multiplier reverses the vector, and zero sends it to the origin.

### Eigenvectors and eigenvalues

A square matrix has as many rows as columns, so its input and output vectors have the same number of entries. An **eigenvector** of a square matrix $A$ is a nonzero vector $v$ whose output is a multiple of $v$. The multiplier is its **eigenvalue**, written $\lambda$ (the Greek letter lambda):
$$Av=\lambda v$$
A positive multiplier keeps the vector pointing the same way, a negative one reverses it, and zero sends it to the origin. All three outputs lie on the input's line through the origin. We exclude the zero vector because $A0=\lambda 0$ holds for every $\lambda$, so it tells us nothing about the matrix's stretch.

### Which outputs stay on their line?

Let's take
$$A=\begin{bmatrix}2&1\\1&2\end{bmatrix}$$
and look at the three inputs in the picture. The grey arrows are the inputs, and the blue arrows are their outputs. The two dashed lines show where the outputs of eigenvectors must land. The blue arrow for $(1,0)$ leaves its input line, the horizontal axis.

Three grey input arrows and the blue arrows the matrix with rows (2, 1) and (1, 2) turns them into. The input (1, 1) becomes (3, 3) on the same dashed line, three times as long. The input (1, minus 1) stays (1, minus 1). The input (1, 0) becomes (2, 1), which points in a new direction

Every nonzero vector on an eigenvector's line is also an eigenvector with the same eigenvalue: scaling the input scales its output by the same amount. For instance, $(2,2)$ and $(-5,-5)$ point opposite ways along the line of $(1,1)$, and $A$ triples both.

To see a negative eigenvalue, try the matrix $P=\begin{bmatrix}0&1\\1&0\end{bmatrix}$, which swaps the two entries of its input. It sends $(1,-1)$ to $(-1,1)$, so $(1,-1)$ has eigenvalue $-1$ for $P$.

**Worked example**

Let's use multiplication to check the three inputs in the picture for $A=\begin{bmatrix}2&1\\1&2\end{bmatrix}$.

1. **Multiply $(1,1)$.** Take the dot product of each row of $A$ with the input.
   $$A\begin{bmatrix}1\\1\end{bmatrix}=\begin{bmatrix}2+1\\1+2\end{bmatrix}=\begin{bmatrix}3\\3\end{bmatrix}=3\begin{bmatrix}1\\1\end{bmatrix}$$

2. **Multiply $(1,-1)$.** The output equals the input, which is a stretch by $1$.
   $$A\begin{bmatrix}1\\-1\end{bmatrix}=\begin{bmatrix}2-1\\1-2\end{bmatrix}=\begin{bmatrix}1\\-1\end{bmatrix}=1\begin{bmatrix}1\\-1\end{bmatrix}$$

3. **Multiply $(1,0)$.** Work out the output before comparing entries.
   $$A\begin{bmatrix}1\\0\end{bmatrix}=\begin{bmatrix}2\\1\end{bmatrix}$$
   The second entry is $1$. Every multiple of $(1,0)$ has second entry $0$, so $(1,0)$ fails the eigenvector test.

**Problem 1**

What is an eigenvector of a square matrix $A$?

- Any vector that $A$ turns through a quarter turn.
- A vector whose entries are the diagonal entries of $A$.
- A vector other than zero that $A$ only stretches, so $Av=\lambda v$ for some number $\lambda$.
- The zero vector, because $A0=0$ for every matrix.

**Problem 2**

In the worked example, $A=\begin{bmatrix}2&1\\1&2\end{bmatrix}$ sends $(1,0)$ to $(2,1)$. Why does that show $(1,0)$ is not an eigenvector?

- An eigenvector must have two entries that are not zero.
- The output $(2,1)$ is longer than the input $(1,0)$.
- The first entry of the output, $2$, is different from the first entry of the input, $1$.
- Any multiple $\lambda(1,0)$ has second entry $0$, but $(2,1)$ has second entry $1$.

## 2. Find eigenvalues of a two-by-two matrix

**In short**

- For a two-by-two matrix, one equation gives the possible multipliers.
- Its solutions are the eigenvalues.
- Put each eigenvalue into the two row equations to find the vectors it scales.

### From guessing to solving

We checked candidate vectors by multiplying. For a two-by-two matrix, we can find the eigenvalues first and then use them to find eigenvectors.

Write $A=\begin{bmatrix}a&b\\c&d\end{bmatrix}$ and $v=(x,y)$. Compare the two entries in $Av=\lambda v$, then subtract the right side from both sides:
$$
\begin{aligned}
ax+by&=\lambda x &&\text{first entry}\\
(a-\lambda)x+by&=0 &&\text{subtract }\lambda x\\
cx+dy&=\lambda y &&\text{second entry}\\
cx+(d-\lambda)y&=0 &&\text{subtract }\lambda y
\end{aligned}
$$

### The equation for the eigenvalues

The two rows say that the matrix with rows $(a-\lambda,b)$ and $(c,d-\lambda)$ sends $v$ to zero. It already sends the zero vector to zero. A nonzero determinant gives each output a unique input, so we need determinant zero. With determinant zero, two different inputs share an output. Their difference is a nonzero input, and its output is the difference of those equal outputs: zero.
$$
\begin{aligned}
0&=(a-\lambda)(d-\lambda)-bc &&\text{set the determinant to zero}\\
&=ad-(a+d)\lambda+\lambda^2-bc &&\text{multiply out}\\
&=\lambda^2-(a+d)\lambda+(ad-bc) &&\text{group terms}
\end{aligned}
$$

This equation in $\lambda$ alone is quadratic: its highest power is two. The quadratic formula gives its solutions, also called roots. Calculate once with $+$ and once with $-$:
$$\lambda=\frac{(a+d)\pm\sqrt{(a+d)^2-4(ad-bc)}}{2}.$$
The expression under the square root is the **discriminant**. A positive discriminant gives two distinct roots; zero gives one repeated root. A negative discriminant gives no real roots. This lesson uses real numbers, so in that case there are no eigenvectors with real entries.

When there are real roots $\lambda_1$ and $\lambda_2$, possibly equal, we can also find them by sum and product. Expand the factored quadratic:
$$
\begin{aligned}
(\lambda-\lambda_1)(\lambda-\lambda_2)&=0 &&\text{factor using the roots}\\
\lambda^2-(\lambda_1+\lambda_2)\lambda+\lambda_1\lambda_2&=0 &&\text{multiply out}
\end{aligned}
$$
Both expansions give the same quadratic. The numbers multiplying $\lambda$ must agree, as must the constant terms:
$$
\begin{aligned}
\lambda_1+\lambda_2&=a+d &&\text{sum}\\
\lambda_1\lambda_2&=ad-bc &&\text{product}
\end{aligned}
$$
### Three matrices side by side

- Our earlier matrix $\begin{bmatrix}2&1\\1&2\end{bmatrix}$ gives the familiar pair:
  $$
  \begin{aligned}
  a+d&=2+2=4 &&\text{sum}\\
  ad-bc&=2\times2-1\times1=3 &&\text{product}\\
  \lambda_1&=3,\quad\lambda_2=1 &&\text{sum }4\text{, product }3
  \end{aligned}
  $$
- The diagonal matrix $\begin{bmatrix}3&0\\0&-1\end{bmatrix}$ scales the axes separately:
  $$
  \begin{aligned}
  a+d&=3+(-1)=2 &&\text{sum}\\
  ad-bc&=3\times(-1)-0=-3 &&\text{product}\\
  \lambda_1&=3,\quad\lambda_2=-1 &&\text{sum }2\text{, product }-3
  \end{aligned}
  $$
- The matrix $\begin{bmatrix}0&-1\\1&0\end{bmatrix}$ sends $(x,y)$ to $(-y,x)$, a quarter turn for every vector. Check the discriminant:
  $$
  \begin{aligned}
  a+d&=0 &&\text{sum}\\
  ad-bc&=1 &&\text{product}\\
  (a+d)^2-4(ad-bc)&=0^2-4\times1=-4<0 &&\text{discriminant}
  \end{aligned}
  $$
  A negative discriminant means it has no real eigenvalues.

Be careful when reading eigenvalues off the diagonal. That works when $bc=0$, because the determinant reduces to $(a-\lambda)(d-\lambda)$.

Plug a root into both row equations to find its eigenvectors. For the diagonal example at $\lambda=3$, we get:
$$
\begin{aligned}
0x+0y&=0 &&\text{first row}\\
-4y&=0 &&\text{second row}
\end{aligned}
$$
The first row allows any $x,y$. The second forces $y=0$, so choose any nonzero $x$, such as $1$, to get $(1,0)$.

**Worked example**

Let's find the eigenvalues and eigenvectors of $A=\begin{bmatrix}2&1\\1&2\end{bmatrix}$ from the equation and check that they agree with the picture.

1. **Write the equation.** Here $a+d=4$ and $ad-bc=2\times2-1\times1=3$.
   $$\lambda^2-4\lambda+3=0$$

2. **Find two numbers with sum $4$ and product $3$.** The only positive integer pair with product $3$ is $3$ and $1$, and its sum is $4$.
   $$(\lambda-3)(\lambda-1)=0,\qquad\lambda=3\text{ or }\lambda=1$$

3. **Find the eigenvector for $\lambda=3$.** Substituting into both rows gives the same line, $y=x$.
   $$\begin{aligned}(2-3)x+y&=0\\x+(2-3)y&=0\end{aligned}$$

4. **Find the eigenvector for $\lambda=1$.** This time both rows give $y=-x$.
   $$\begin{aligned}(2-1)x+y&=0\\x+(2-1)y&=0\end{aligned}$$

Here both lines allow any nonzero $x$; taking $x=1$ gives $(1,1)$ and $(1,-1)$. If the equations force $x=0$, choose a nonzero $y$ instead.

**Problem 1**

For $A=\begin{bmatrix}a&b\\c&d\end{bmatrix}$, which equation do the eigenvalues $\lambda$ solve?

- $\lambda^2+(a+d)\lambda+(ad-bc)=0$
- $\lambda^2-(a+d)\lambda+(ad+bc)=0$
- $\lambda^2-(a+d)\lambda+(ad-bc)=0$
- $\lambda=a$ or $\lambda=d$

**Problem 2**

In the worked example, step 3 writes $(2-3)x+y=0$ for $A=\begin{bmatrix}2&1\\1&2\end{bmatrix}$. Where does that equation come from?

- It is the eigenvalue equation $\lambda^2-4\lambda+3=0$ with $\lambda=3$ put in.
- It is the second row of $Av=3v$.
- It is the first row of $Av=3v$, with $3x$ moved to the left.
- It says the eigenvalues add up to $2+2$.

## 3. Split any matrix into turn, stretch, turn

**In short**

- The SVD splits any matrix into three moves.
- Line up the input directions with the axes, stretch along the axes, then point the results in the output directions.
- The lengths produced from unit vectors in those chosen directions are the singular values.

### Three moves for any matrix

The **singular value decomposition** (SVD) writes any matrix as three factors that reproduce its action: line up chosen input directions with the input axes, scale along the axes, then turn to the output directions. Each turn may include a mirror flip.

This works even when the matrix has no real eigenvectors. Take
$$B=\begin{bmatrix}4&-3\\6&8\end{bmatrix}.$$
The sum $a+d$ is $4+8=12$, and the determinant $ad-bc$ is $32-(-18)=50$. Its discriminant is negative:
$$12^2-4\times50=-56.$$

### Turn, stretch, turn

The unit input arrows trace a circle. Their outputs trace an ellipse, an oval. The green input $v_1=(0.6,0.8)$ and orange input $v_2=(-0.8,0.6)$ give the farthest and nearest outputs from the center: $(0,10)$ and $(-5,0)$. The stretches give those lengths. The last turn aims the arrows along unit vectors $u_1=(0,1)$ and $u_2=(-1,0)$. We'll find the inputs below.

Four panels, read across the top row then the bottom row. One: a circle of radius 1 with a green arrow v1 = (0.6, 0.8) and an orange arrow v2 = (minus 0.8, 0.6). Two: after the first turn, the green arrow lies along the x-axis and the orange along the y-axis. Three: after the stretch, an ellipse with the green arrow 10 long along x and the orange 5 long along y. Four: after the second turn, the green arrow points up, 10 long, and the orange points left, 5 long. The last two panels use a smaller scale

### The singular value decomposition

For an $m$-row, $n$-column matrix $A$, the three factors are:
$$A=USV^\top$$
$V$ and $U$ are square orthogonal matrices whose columns are the unit input directions $v_i$ and unit output directions $u_i$, respectively. Read from right to left:

1. $V^\top$ puts the dot product with $v_i$ into input coordinate $i$.
2. $S$ has the same shape as $A$. Its only possibly nonzero entries are at matching row and column indices. Each such entry $s_i$ scales coordinate $i$. Extra inputs are dropped; extra outputs are filled with zeros.
3. $U$ points output coordinate $i$ along $u_i$, so $Av_i=s_i u_i$ for each matched pair.

The entries $s_i$ are the **singular values**, the nonnegative stretches in descending order.

### Where the directions come from

To find perpendicular inputs with perpendicular outputs, rewrite the outputs' dot product:
$$
\begin{aligned}
(Av_i)^\top(Av_j)&=v_i^\top(A^\top A)v_j &&\text{transpose and regroup}\\
&=\lambda_j(v_i^\top v_j) &&\text{if }A^\top A v_j=\lambda_j v_j
\end{aligned}
$$
The symmetric matrix $A^\top A$ always has a full set of perpendicular unit eigenvectors; we'll use that fact without proof. Outputs of different chosen inputs have dot product zero. When $i=j$, the dot product gives the squared output length $\lambda_i$, so $s_i=\sqrt{\lambda_i}$.

For $s_i>0$, divide $Av_i$ by $s_i$ to get $u_i$. Fill unused output directions with unit vectors at right angles to all the others. Their coordinates are zero after $S$, so those choices leave the output unchanged.

**Worked example**

Let's find the three moves for $B=\begin{bmatrix}4&-3\\6&8\end{bmatrix}$ with the eigenvalue method, then follow $v_1$ through them.

1. **Multiply $B^\top$ by $B$.** Take the dot product of each row of $B^\top$ with each column of $B$.
   $$B^\top B=\begin{bmatrix}4&6\\-3&8\end{bmatrix}\begin{bmatrix}4&-3\\6&8\end{bmatrix}=\begin{bmatrix}52&36\\36&73\end{bmatrix}$$

2. **Find its eigenvalues.** Put the sum $52+73=125$ and product $52\times73-36\times36=2500$ into the quadratic formula.
   $$\lambda=\frac{125\pm\sqrt{125^2-4\times2500}}2=\frac{125\pm75}2$$
   This gives $100$ and $25$, so the singular values are $\sqrt{100}=10$ and $\sqrt{25}=5$.

3. **Find the first input direction.** Putting $\lambda=100$ into the first row's equation gives $y=\tfrac43x$, and $(3,4)$ is on that line. Its length is $\sqrt{3^2+4^2}=5$, so divide both entries by $5$.
   $$(52-100)x+36y=0,\qquad v_1=(0.6,0.8)$$

4. **Find the other input direction.** Put $\lambda=25$ into the two row equations.
   $$\begin{aligned}27x+36y&=0 &&\text{divide by }9\\36x+48y&=0 &&\text{divide by }12\end{aligned}$$
   Both simplify to $3x+4y=0$. Choose $(-4,3)$ and divide by its length $5$ to get $v_2=(-0.8,0.6)$. The dot product with $v_1$ is $0.6(-0.8)+0.8(0.6)=0$.

5. **Find the first output direction.** Multiply $B$ by $v_1$, then divide the resulting vector by $s_1$ to make it unit length.
   $$u_1=\tfrac{1}{10}Bv_1=\tfrac{1}{10}(0,10)=(0,1)$$

6. **Find the other output direction.** Do the same for the second input and its stretch.
   $$u_2=\tfrac15Bv_2=\tfrac15(-5,0)=(-1,0)$$

7. **Turn $v_1$ onto an axis.** $V^\top$ dots it with $v_1$ and $v_2$.
   $$V^\top v_1=\begin{bmatrix}0.6&0.8\\-0.8&0.6\end{bmatrix}\begin{bmatrix}0.6\\0.8\end{bmatrix}=\begin{bmatrix}1\\0\end{bmatrix}$$

8. **Stretch along the axes.** $S$ stretches the first axis by $10$ and the second by $5$.
   $$S\begin{bmatrix}1\\0\end{bmatrix}=\begin{bmatrix}10&0\\0&5\end{bmatrix}\begin{bmatrix}1\\0\end{bmatrix}=\begin{bmatrix}10\\0\end{bmatrix}$$

9. **Turn to the output direction.** Put $u_1=(0,1)$ and $u_2=(-1,0)$ into the columns of $U$. This matrix makes a quarter turn.
   $$U\begin{bmatrix}10\\0\end{bmatrix}=\begin{bmatrix}0&-1\\1&0\end{bmatrix}\begin{bmatrix}10\\0\end{bmatrix}=\begin{bmatrix}0\\10\end{bmatrix}$$

That's $Bv_1$. The same moves take $v_2$ to $(0,1)$, then $(0,5)$, then $(-5,0)=Bv_2$.

Two perpendicular unit vectors in the plane are independent and span the plane, so every input is a sum of multiples of them. The dot products give the two coefficients: taking the dot product with either unit vector cancels the other term. For example, the coefficients of $(1,0)$ are $0.6$ and $-0.8$:
$$0.6v_1-0.8v_2=0.6(0.6,0.8)-0.8(-0.8,0.6)=(1,0).$$
Matrix multiplication distributes over the sum, so checking both directions checks every input.

**Problem 1**

The SVD writes a matrix as $A=USV^\top$. What do the three moves do to an input vector, in the order they happen?

- It finds the eigenvectors of $A$ and stretches each one by its eigenvalue.
- $U$ turns it, $S$ stretches along the axes, then $V^\top$ turns it again.
- $V^\top$ turns it, $S$ stretches along the axes, then $U$ turns it again.
- $V^\top$ stretches it, $S$ turns it, then $U$ stretches it again.

**Problem 2**

In the worked example, $V^\top v_1=(1,0)$ for $v_1=(0.6,0.8)$ and $v_2=(-0.8,0.6)$. Why does it come out as exactly $(1,0)$?

- $V^\top$ stretches $v_1$ by $s_1=10$ and then divides by $10$, which leaves a length-$1$ arrow along the first axis.
- The rows of $V^\top$ are $v_1$ and $v_2$; $v_1\cdot v_1=1$ because its length is $1$, and $v_2\cdot v_1=0$ because they're perpendicular.
- The first output entry is $0.6+0.8$ rounded down to $1$, and the second is $0.8-0.8=0$ from the other row.
- $V^\top$ turns every vector of length $1$ onto the first axis, so any length-$1$ input comes out as $(1,0)$.

## 4. Approximate a matrix with fewer numbers

**In short**

- The SVD writes a matrix as a sum of pieces, one per stretch.
- Keeping just the biggest stretches can save space.
- On unit inputs, the largest output error equals the biggest stretch we dropped.

### Keep just the biggest stretches

A **low-rank approximation** is a copy that keeps only a few independent output directions. Each SVD piece $s_iu_iv_i^\top$ takes the input's coordinate along $v_i$ and scales $u_i$ by it times $s_i$. Adding these pieces puts the stretched coordinates of $USV^\top$ back together.

For a two-by-two matrix, each column-times-row piece is two-by-two. The first sends $v_1$ to $s_1u_1$ and $v_2$ to zero; the second sends $v_2$ to $s_2u_2$ and $v_1$ to zero.
$$A=s_1u_1v_1^\top+s_2u_2v_2^\top.$$

Matrix columns span all possible outputs. Each nonzero stretch adds one perpendicular direction to that same span, so counting nonzero stretches gives the rank. Keeping the $k$ largest pieces gives $A_k$, of rank at most $k$. Keeping just the first gives $A_1$; its nonzero columns are multiples of $u_1$.

### Measure what the copy leaves out

Compare outputs on the same unit input so input length cannot inflate the error. For $x=c_1v_1+c_2v_2$, the perpendicular components form the legs of a triangle with hypotenuse $1$, so $|c_2|\le1$. Subtracting the copy's output cancels the first piece:
$$
\begin{aligned}
Ax-A_1x&=s_2c_2u_2 &&\text{output difference}\\
\|Ax-A_1x\|&=s_2|c_2| &&\text{length of that difference}
\end{aligned}
$$
The error reaches $s_2$ at $x=v_2$, where the copy loses the whole output. With several stretches dropped, the squared error adds the squares of the perpendicular omitted components. Each is scaled by at most the biggest discarded stretch, and the squared input coordinates sum to $1$. The unit input in that discarded direction reaches the bound. Keeping every nonzero piece gives zero error.

When a nonzero piece is dropped, no rank-$k$ matrix can improve this maximum. It sends the first $k+1$ input directions to dependent outputs, so some unit combination of those inputs maps to zero. The original's output for that combination has length at least $s_{k+1}$.

The picture compares unit inputs under $B$ (grey ellipse) and $B_1$ (green segment). The red gap at $v_2$ is $5$.

Outputs for unit inputs. B traces the grey ellipse, reaching 10 up and down and 5 left and right of the origin. B1 traces the green segment from (0, minus 10) to (0, 10). For v2, B gives (minus 5, 0) and B1 gives (0, 0); the red gap is 5

### When storing the pieces saves space

Store the scaled column $s_i u_i$ and the row $v_i^\top$ for each kept piece. That takes $k(m+n)$ entries versus $mn$. The two-by-two example saves nothing; rank $8$ in a $1000\times1000$ matrix takes $16{,}000$ entries instead of a million.

**Worked example**

Let's build the rank-1 copy of $B=\begin{bmatrix}4&-3\\6&8\end{bmatrix}$ from its first stretch $s_1=10$ and directions $u_1=(0,1)$ and $v_1=(0.6,0.8)$. We'll compare its outputs with $B$'s.

1. **Build the first piece.** A column times a row gives each entry as one entry of $u_1$ times one entry of $v_1$, then everything is multiplied by $s_1=10$.
   $$B_1=10\begin{bmatrix}0\times0.6&0\times0.8\\1\times0.6&1\times0.8\end{bmatrix}=\begin{bmatrix}0&0\\6&8\end{bmatrix}$$

2. **Build the second piece.** The same recipe with stretch $s_2=5$, output direction $u_2=(-1,0)$ and input direction $v_2=(-0.8,0.6)$ gives what the copy leaves out.
   $$5\begin{bmatrix}-1\times(-0.8)&-1\times0.6\\0\times(-0.8)&0\times0.6\end{bmatrix}=\begin{bmatrix}4&-3\\0&0\end{bmatrix}$$

3. **Check that the pieces add up to $B$.** Adding entry by entry gives the matrix we started with.
   $$\begin{bmatrix}0&0\\6&8\end{bmatrix}+\begin{bmatrix}4&-3\\0&0\end{bmatrix}=\begin{bmatrix}4&-3\\6&8\end{bmatrix}$$

4. **Compare outputs for $v_1$.** The copy gets this direction exactly right.
   $$B_1v_1=\begin{bmatrix}0\\6\times0.6+8\times0.8\end{bmatrix}=\begin{bmatrix}0\\10\end{bmatrix}=Bv_1$$

5. **Compare outputs for $v_2$.** Here the copy gives zero, while $B$ gives $(-5,0)$.
   $$B_1v_2=\begin{bmatrix}0\\6\times(-0.8)+8\times0.6\end{bmatrix}=\begin{bmatrix}0\\0\end{bmatrix}$$

So the rank-1 copy is exact along $v_1$ and off by $5=s_2$ along $v_2$, the largest error any length-1 input can have.

Now imagine another original matrix with the same directions and first stretch, but with $s_2=0.5$. The copy stays the same, and its maximum output error against this new original is $0.5$. With $s_2=0$, the same copy matches the original exactly.

**Problem 1**

Given the SVD of a nonzero matrix $A$, which method guarantees a rank-1 copy with the smallest maximum output error over all unit input vectors?

- Keep only the piece $s_1u_1v_1^\top$ with the largest singular value.
- Keep only the piece with the smallest singular value.
- Round every entry of $A$ to the nearest whole number.
- Keep the first row of $A$ and set the rest to zero.

**Problem 2**

In the worked example, why does $B_1v_2=(0,0)$ for $B_1=\begin{bmatrix}0&0\\6&8\end{bmatrix}$ and $v_2=(-0.8,0.6)$?

- $B_1=10u_1v_1^\top$ dots the input with $v_1$ first, and $v_1\cdot v_2=0$ because they're perpendicular.
- $B_1$ is a rank-1 copy, and a rank-1 copy of a matrix sends every input to $(0,0)$.
- $B_1$ has a row of zeros, and a matrix with a row of zeros sends every input to $(0,0)$.
- $v_2$ has length $1$, and $B_1$ sends every length-$1$ input it is given to $(0,0)$.

## Key takeaways

- An eigenvector $v$ of a square matrix $A$ is nonzero and satisfies $Av=\lambda v$. Its eigenvalue $\lambda$ is the signed multiplier, and every nonzero vector on the same line shares it.
- For a two-by-two matrix with rows $(a,b)$ and $(c,d)$, solve $\lambda^2-(a+d)\lambda+(ad-bc)=0$. Plug each real solution into both row equations and choose a nonzero vector that satisfies both. A row that reduces to $0=0$ is true for every vector.
- Every matrix has an SVD, $A=USV^\top$. Read from right to left, $V^\top$ turns the input directions onto the axes, $S$ stretches them, and $U$ turns them onto the output directions. Either turn may include a mirror flip. For our $2\times2$ case, the stretches are $s_1\ge s_2\ge0$, with $Av_1=s_1u_1$ and $Av_2=s_2u_2$. They are the square roots of the eigenvalues of $A^\top A$.
- Keeping the $k$ biggest pieces, such as $s_1u_1v_1^\top$, gives a best approximation of rank at most $k$. Its maximum output error over unit inputs is the largest discarded singular value, or zero when all nonzero pieces are kept. Storing the pieces saves space when $k(m+n)<mn$.

**Next:** A language model stores many of its learned numbers in weight matrices. To adapt that model to new examples, LoRA keeps those matrices fixed and learns a separate low-rank change to add to them. The savings come from learning fewer numbers for the change.

---

# What a learner starting Eigenvalues, eigenvectors and SVD (eigen-svd) has been taught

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

### Matrices and matrix-vector multiplication (matrices)
Matrices as linear maps; shapes; matrix-vector and matrix-matrix products.
- **Multiply a matrix by a vector**: A matrix is a grid that can hold one example in each row. Its shape gives the number of rows and columns. Multiplying it by a vector takes one dot product per row. The result gives one answer for every row.
- **Multiply two matrices**: Put each set of prediction weights in its own column of a second matrix. Dot each row of the first matrix with each column of the second. The result gives every prediction for every example. Add the same fixed amount down a column to adjust that prediction for every example.

### Determinants (determinants)
Signed area scaling, orientation and the 2×2 determinant; zero area and lost information.
- **Measure changes to a square**: A matrix can stretch or flip a square into a new shape. The size of the determinant tells you what number the area is multiplied by. A negative determinant also tells you the shape has flipped.
- **Calculate a determinant**: For two rows and two columns, start with the top-left entry times the bottom-right entry. Then subtract the top-right entry times the bottom-left entry. That gives the determinant, whose size tells how area scales and whose sign records a flip.
- **Check whether information is lost**: A matrix can flatten a square into a line or a point. Then its determinant is zero, and different inputs share an output. Only a nonzero determinant lets us recover every input uniquely.
- **Find determinants with row moves**: Adding a multiple of one row to another keeps the determinant unchanged. Swapping two rows reverses its sign. Make zeros below the diagonal, then multiply the diagonal entries and account for every swap.

### Inverses, transposes and linear systems (inverses-linear-systems)
The identity matrix, undoing a matrix with its inverse, the 2×2 inverse formula, transpose rules and symmetric matrices, and solving Ax = b by elimination.
- **Undo a matrix with its inverse**: The identity matrix leaves every vector unchanged. Multiplying a matrix by its inverse gives the identity. For a square matrix, a nonzero determinant tells us that this inverse exists.
- **Solve equations by removing unknowns**: Store each equation's numbers and total together in one row. Swap whole rows when needed, then subtract row multiples to remove unknowns. Solve from the bottom row upwards, putting each known value back into earlier rows. A false equation means there is no shared solution.
- **Swap a matrix's rows and columns**: Transposing a matrix swaps its rows and columns. Transposing a product also reverses the order of its two matrices. Multiplying a transpose by its original matrix makes entries on opposite sides of the diagonal match. That matching pattern is called symmetry.

### Linear independence, span and rank (rank-span)
Linear combinations and span, testing whether vectors are independent, rank as the number of independent columns, and when Ax = b has one, no or infinitely many solutions.
- **Build vectors from other vectors**: Scaling vectors and adding them lets us build new vectors. All the vectors we can reach this way form their span. A target is in the span exactly when some choice of amounts reaches it.
- **Test independence and find rank**: Some vectors can be built from the others, so they add no new direction. Independent vectors each add a direction the others cannot supply. A matrix's rank is the largest number of independent columns we can choose.
- **Tell how many solutions a system has**: A matrix times a vector combines the matrix's columns. Multiplying a sum of vectors gives the sum of their separate outputs. An equation has a solution only if those columns can build the target. If they can, independent columns give one solution and dependent columns give infinitely many.
- **Store a big matrix as two small ones**: Multiplying one column by one row makes a matrix whose columns lie along one line. More generally, a product can only reach vectors built from the first matrix's columns. When few columns are needed, keeping the two smaller matrices can save many numbers.

### Orthogonality and projections (orthogonality-projections)
Projecting a vector onto a line, orthonormal vectors and orthogonal matrices (QᵀQ = I), and least squares as projecting onto a matrix's columns.
- **Project a vector onto a line**: A projection gives the vector on a line nearest to the vector we started with. Picture dropping from the original tip straight to the line at a right angle. The projection runs from the origin to where you land.
- **Matrices whose inverse is their transpose**: A square matrix is called orthogonal when its columns have length one and meet at right angles. Those columns make the transpose its inverse. An orthogonal matrix keeps every vector's length the same.
- **Fit a line by squaring prediction errors**: A prediction error is the measured height minus the line's height at the same time. Squaring those errors and adding them gives a score for the line. Least squares chooses the line with the smallest score.

## Notation and ideas already taught
- ℝⁿ notation (introduced by vectors)
- Σ summation (introduced by vectors)
- transpose ⊤ / .T (introduced by matrices)
- matrix notation (introduced by matrices)
- determinant notation (introduced by determinants)
- cosine similarity (introduced by dot-product)
- scalar projection (introduced by dot-product)
- Determinant from pivots and row swaps (introduced by determinants)
- Row operations (row addition, row swap) (introduced by determinants, inverses-linear-systems)
- Pivot (introduced by determinants, rank-span)
- A(x+y)=Ax+Ay (introduced by rank-span)
- Matrix shape notation R^{m×n} (introduced by matrices)
- augmented matrix [A|b] (introduced by inverses-linear-systems)
- back-substitution (introduced by inverses-linear-systems)

## Soft links (helpful background, NOT guaranteed; anything only taught here counts as untaught)

## Not yet taught at this point
- Python's random.seed (introduced by q-learning)
- ones vector 𝟏 (introduced by linear-regression)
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
- GRPO (introduced by rl-verifiable-rewards)
- group-relative advantage (introduced by rl-verifiable-rewards)
- reward over-optimisation (introduced by reward-hacking)
- sycophancy (introduced by reward-hacking)
- reward model ensemble (introduced by reward-hacking)
- Goodhart's law (introduced by reward-hacking)
- proxy reward (introduced by reward-hacking)
- best-of-n sampling (introduced by reward-hacking)
- stronger judge (introduced by reward-hacking)
