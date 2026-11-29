# Orthogonality and projections

## Recap

- **Linear independence, span and rank:** The column space of $A$ is the span of its columns. $Ax=b$ has a solution only when $b$ is in the column space of $A$.

### What is a projection?

A projection finds the point on a line or a plane that is closest to the tip of a given vector. The move from that point back to the original tip meets the line or plane at right angles.

In machine learning, we can train a model by choosing predictions that miss the observed values by as little as possible. For a prediction line, subtract each predicted height from the observed height, square each difference and add the squares. **Least squares** chooses the line with the smallest total. Stack the heights into vectors, one entry per observation, and the closest prediction vector tells us which line to use.

We'll also use right angles to spot matrices we can undo just by swapping rows and columns.

## 1. Project a vector onto a line

**In short**

- A projection gives the vector on a line nearest to the vector we started with.
- Picture dropping from the original tip straight to the line at a right angle.
- The projection runs from the origin to where you land.

### Where the perpendicular meets the line

The **projection** of a vector $x$ onto the line through a nonzero vector $u$ is the vector $p$ on that line whose tip is closest to the tip of $x$.

In the dot product lesson, we used the length of the shadow that $x=(7,1)$ casts along the line through $u=(6,8)$. Here we use the whole vector from the origin to the end of that shadow.

Trace the red dashed arrow backwards from the tip of $x$ to where it meets the line at a right angle. That's the tip of the orange projection $p=(3,4)$. To see why it is closest, start at the grey dot $q$ instead. The stretch from $q$ to $p$ and the red arrow from $p$ to $x$ are the two sides that meet at a right angle. By Pythagoras' rule, the squared length of the dotted side from $q$ to $x$ is the sum of the other two squared lengths. Any nonzero stretch along the line makes it longer than the red arrow.

From the origin, the blue arrow u = (6, 8) and the green arrow x = (7, 1). The orange arrow p = (3, 4) runs halfway along u. A red dashed arrow, the leftover x minus p = (4, minus 3), runs from the tip of p to the tip of x and meets u's line at a right angle. A grey dot q on u's line at (1.5, 2) has a grey dotted path to the tip of x

### The formula

The leftover $x-p$ is at right angles to $u$. Vectors with zero dot product are called **orthogonal**: when both vectors are nonzero, they meet at a right angle. This lets us find the scale of $u$ that makes the projection:

$$p=\frac{u^\top x}{u^\top u}\,u.$$

The numerator $u^\top x$ dots the line's direction $u$ with $x$. The denominator $u^\top u$ dots $u$ with itself, giving its squared length.

Why this fraction? Call the number of copies $k$, so the projection is $ku$. Set the dot product of the leftover and $u$ to zero and solve for $k$:
$$
\begin{aligned}
u^\top(x-ku)&=0 &&\text{require an orthogonal leftover}\\
u^\top x-k\,u^\top u&=0 &&\text{multiply out the dot product}\\
u^\top x&=k\,u^\top u &&\text{add }k\,u^\top u\text{ to both sides}\\
k&=\frac{u^\top x}{u^\top u} &&\text{divide by the squared length}
\end{aligned}
$$

**Worked example**

Let's project $x=(7,1)$ onto the line through $u=(6,8)$, and check that the leftover really is orthogonal to $u$.

1. **Find the dot product of $u$ and $x$.** This is the top of the fraction.
   $$u^\top x=6\times7+8\times1=50$$

2. **Find $u^\top u$.** This is $u$'s length squared, the bottom of the fraction.
   $$u^\top u=6^2+8^2=100$$

3. **Divide to find how many copies of $u$ we need.** This number is $k$.
   $$k=\frac{50}{100}=0.5$$

4. **Scale $u$ by that number.** The projection is a multiple of $u$, so it lies on $u$'s line.
   $$p=0.5\times(6,8)=(3,4)$$

5. **Find the leftover.** Subtract the projection from the original vector.
   $$
   \begin{aligned}
   x-p&=(7,1)-(3,4) &&\text{subtract the projection}\\
   &=(4,-3) &&\text{subtract matching entries}
   \end{aligned}
   $$

6. **Check that the leftover is orthogonal to $u$.** Its dot product with $u$ should be zero.
   $$u^\top(x-p)=6\times4+8\times(-3)=0$$

So $x$ splits into $(3,4)$ along the line plus $(4,-3)$ at right angles to it. Measure the leftover to find the distance to the line:
$$
\begin{aligned}
\|x-p\|&=\sqrt{4^2+(-3)^2} &&\text{use the leftover's components}\\
&=\sqrt{16+9} &&\text{square them}\\
&=\sqrt{25} &&\text{add the squares}\\
&=5 &&\text{take the square root}
\end{aligned}
$$

Be careful to divide by the squared length in step 3. Dividing by the length $10$ gives $5u=(30,40)$, ten times as far from the origin along the line as the true projection. Dividing $u$ itself by its length is useful for a different reason: it gives a **unit vector**, a vector of length $1$ pointing the same way as $u$.

**Problem 1**

What is the projection of a vector $x$ onto the line through a vector $u$?

- The vector $x-u$ that runs from the tip of $u$ to the tip of $x$.
- The vector on the line through $u$ that is closest to $x$.
- The vector at right angles to $u$ that has the same length as $x$.
- The number $u^\top x/u^\top u$ of copies of $u$ that make the shadow.

**Problem 2**

In the worked example projecting $x=(7,1)$ onto $u=(6,8)$, why is $u^\top x=50$ divided by $u^\top u=100$ rather than by $u$'s length $10$?

- Dividing by $u^\top u$ makes the leftover orthogonal to $u$, giving $p=0.5u=(3,4)$.
- Dividing by $10$ would make the projection shorter than the shadow.
- The number $100$ is the dot product of $x$ and $u$, the top of the fraction.
- Dividing $u$ by $100$ turns it into a unit vector pointing the same way.

## 2. Matrices whose inverse is their transpose

**In short**

- A square matrix is called orthogonal when its columns have length one and meet at right angles.
- Those columns make the transpose its inverse.
- An orthogonal matrix keeps every vector's length the same.

### Orthogonal matrices

An **orthogonal matrix** is a square matrix whose columns have length 1 and meet pairwise at right angles. We call a set of vectors with these two properties **orthonormal**. The right angles made the dot product zero in the projection step. Here, those zeros help the transpose undo the matrix.

Look at the blue $(0.6,0.8)$ and green $(-0.8,0.6)$ arrows. Both tips sit on the circle of radius 1, and the little square marks their right angle. The grey arrows show the horizontal and vertical unit directions before we turn them.

A grey half circle of radius 1 around the origin. The blue arrow (0.6, 0.8) and the green arrow (minus 0.8, 0.6) both end on the circle, so both have length 1, and a small square at the origin marks the right angle between them. The grey dashed horizontal (1, 0) and vertical (0, 1) arrows are the original directions before they turn to blue and green

### Why the transpose undoes the matrix

Stand the blue and green vectors side by side as the columns of $Q$:

$$Q=\begin{bmatrix}0.6&-0.8\\0.8&0.6\end{bmatrix}.$$

To see whether $Q^\top$ undoes $Q$, check whether applying $Q$ and then $Q^\top$ gives the identity matrix $I$. To find entry $(i,j)$ of $Q^\top Q$:

1. Dot row $i$ of $Q^\top$ with column $j$ of $Q$.
2. Row $i$ of $Q^\top$ is column $i$ of $Q$, so this dots two columns of $Q$.
3. Matching columns give 1; different columns give 0. Those entries make the identity:

$$Q^\top Q=I.$$

We also need to know that $Q$ has an inverse. If two inputs gave the same output, their difference $z$ would satisfy $Qz=0$. Let's see which differences can do that:
$$
\begin{aligned}
Q^\top Qz&=Q^\top0 &&\text{multiply by the transpose}\\
Iz&=0 &&\text{substitute }I\text{ and multiply on the right-hand side}\\
z&=0 &&\text{use the identity}
\end{aligned}
$$
So $Q$ never sends different inputs to the same output. As in the determinants lesson, for a square matrix that means the inverse exists. Multiply both sides by $Q^{-1}$ on the right so it sits next to $Q$:
$$
\begin{aligned}
Q^\top(QQ^{-1})&=IQ^{-1} &&\text{multiply on the right and group}\\
Q^\top I&=IQ^{-1} &&\text{use }QQ^{-1}=I\\
Q^\top&=Q^{-1} &&\text{remove the identity matrices}
\end{aligned}
$$
We can therefore solve $Qx=b$ with $x=Q^\top b$.

The same identity shows that any orthogonal matrix preserves the length of an input vector $x$:
$$
\begin{aligned}
\|Qx\|^2&=(Qx)^\top Qx &&\text{write squared length as a self-dot product}\\
&=x^\top Q^\top Qx &&\text{transpose the product}\\
&=x^\top x &&\text{use }Q^\top Q=I\\
&=\|x\|^2 &&\text{recognise the original squared length}
\end{aligned}
$$
This $Q$ is a **rotation matrix**. The blue arrow makes an angle of about $53^\circ$ with the horizontal grey arrow (their dot product gives a cosine of $0.6$). The vertical grey arrow turns through the same angle to reach the green one. Every vector turns with them because $Q$ combines the turned directions with the original weights.

**Worked example**

Let's check that $Q=\begin{bmatrix}0.6&-0.8\\0.8&0.6\end{bmatrix}$ is orthogonal, then use its transpose to solve $Qx=b$ for $b=(2,11)$.

1. **Check that each column has length 1.** We square each column's entries and add them. The second column, $(-0.8,0.6)$, has the same two numbers squared, so both columns give the same sum.
   $$0.6^2+0.8^2=0.36+0.64=1$$

2. **Check that the columns are orthogonal.** Their dot product should be zero. The two products are $-0.48$ and $0.48$.
   $$0.6\times(-0.8)+0.8\times0.6=0$$

3. **Multiply $b$ by $Q^\top$.** Since $Q^{-1}=Q^\top$, this gives the solution. The rows of $Q^\top$ are the columns of $Q$, so each entry of $x$ is one column of $Q$ dotted with $b$.
   $$x=\begin{bmatrix}0.6\times2+0.8\times11\\-0.8\times2+0.6\times11\end{bmatrix}=\begin{bmatrix}10\\5\end{bmatrix}$$

   The dot products tell us how many copies of each column make up $b$. Recall the projection formula: for a unit direction $u$, the denominator $u^\top u$ is $1$, so the number of copies is just $u^\top b$.

4. **Check by multiplying by $Q$.** Putting $x$ back in should give $b$.
   $$Q\begin{bmatrix}10\\5\end{bmatrix}=\begin{bmatrix}6-4\\8+3\end{bmatrix}=\begin{bmatrix}2\\11\end{bmatrix}$$

So $x=(10,5)$. Check that the lengths agree by comparing their squares:
$$
\begin{aligned}
\|x\|^2&=10^2+5^2 &&\text{square the input entries}\\
&=125 &&\text{add the squares}\\
\|b\|^2&=2^2+11^2 &&\text{square the output entries}\\
&=125 &&\text{add the squares}
\end{aligned}
$$
That fits with $Q$ preserving lengths.

### When the columns have length 5

Be careful to check the column lengths too. Let's find the inverse of $M=\begin{bmatrix}3&-4\\4&3\end{bmatrix}$, whose columns are orthogonal and have length $5$.

1. **Form $M^\top M$.** Matching columns give $25$, and different columns give $0$. We can write the result as $25I$: multiplying every entry of $I$ by $25$ puts $25$ down the diagonal and leaves the other entries zero.
   $$M^\top M=\begin{bmatrix}25&0\\0&25\end{bmatrix}=25I$$

2. **Divide by $25$.** The product now gives the identity, so the same reasoning as for $Q$ gives the inverse.
   $$(M^\top/25)M=I$$

The inverse of $M$ is $M^\top/25$. That extra division accounts for the longer columns.

**Problem 1**

What is an orthogonal matrix?

- A square matrix that is equal to its own transpose.
- A square matrix whose columns have length 1 and are orthogonal.
- A square matrix whose determinant is zero, so it has no inverse.
- A square matrix whose columns are orthogonal, whatever their lengths.

**Problem 2**

In the worked example solving $Qx=b$ for $Q=\begin{bmatrix}0.6&-0.8\\0.8&0.6\end{bmatrix}$ and $b=(2,11)$, why does multiplying $b$ by $Q^\top$ give $x$?

- The first two checks show orthonormal columns, so $Q^\top Q=I$ and $Q^\top$ undoes $Q$.
- Every $2\times2$ matrix has its transpose as its inverse, so no checks are needed.
- $Q$ equals its own transpose, so multiplying by $Q^\top$ is the same as by $Q$.
- Multiplying by $Q^\top$ projects $b$ onto $Q$'s first column, which is $x$.

## 3. Fit a line by squaring prediction errors

**In short**

- A prediction error is the measured height minus the line's height at the same time.
- Squaring those errors and adding them gives a score for the line.
- Least squares chooses the line with the smallest score.

### Least squares for three delays

**Least squares** picks predictions that give the smallest sum of squared errors. Each error is the measured value minus the prediction for that measurement.

Suppose a program measures how long a server takes to answer requests. It records delays of $1$, $3$ and $2$ milliseconds at times $t=-1$, $0$ and $1$, with $t=0$ the middle time. We want to predict the delay with $y=c+mt$, where $c$ is the height at $t=0$ and $m$ is the slope, the change in height per unit of time.

In the matrix $A$ below, each row gives one prediction. The first column is all ones because each prediction includes one copy of $c$. The second column gives the time that multiplies $m$.

$$\begin{bmatrix}1&-1\\1&0\\1&1\end{bmatrix}\begin{bmatrix}c\\m\end{bmatrix}=\begin{bmatrix}1\\3\\2\end{bmatrix}.$$

The coefficients $x=(c,m)$ specify the line, and $b$ holds the measured delays. No line hits all three readings, so $Ax=b$ has no exact solution. We'll check that in the example.

### The closest point instead

Each point in prediction space has three coordinates, one predicted delay per time. Changing $c$ moves it along the first column of $A$. Changing $m$ moves it along the second. These two directions sweep out a plane. Project $b$ onto that plane to get the closest predictions $A\hat x$, where $\hat x$ ("x hat") holds the fitted $c$ and $m$. The error vector $e=b-A\hat x$ runs from the projection to $b$.

Draw a line through $A\hat x$ along either column direction. The closest point on this line to $b$ must still be $A\hat x$: the whole line lies in the plane. In step 1 the closest point on a line was where the perpendicular met it. The same geometry applies here, so $e$ meets both column directions at a right angle.

Each entry of $A^\top e$ dots the error with a column of $A$. Set these dot products to zero:
$$
\begin{aligned}
A^\top(b-A\hat x)&=0 &&\text{make the error orthogonal to each column}\\
A^\top b-A^\top A\hat x&=0 &&\text{multiply out}\\
A^\top A\hat x&=A^\top b &&\text{move one term across}
\end{aligned}
$$
These are the **normal equations**. Here normal means perpendicular to every column of $A$.

### What the closest point makes smallest

The squared length of $e$ adds up the three squared errors. So the closest point gives the smallest sum. The plot shows the fitted line in orange and the prediction errors as vertical red gaps.

The three points (minus 1, 1), (0, 3) and (1, 2) on axes of t and y, with the orange least-squares line y = 2 + 0.5t. Red dashed vertical gaps show the errors: minus 0.5 at t = minus 1, 1 at t = 0 and minus 0.5 at t = 1

**Worked example**

Let's fit $y=c+mt$ to the points $(-1,1)$, $(0,3)$ and $(1,2)$ with the normal equations, using $A$ and $b=(1,3,2)$ from above.

Two points at different times fix a line. Use the two outside points because they make the middle height easy to check. Halfway between heights $1$ and $2$, the line must have height $1.5$. At $t=0$ the line's height is $c$ because $mt$ vanishes. The middle reading would require $c=3$, so we need a best fit.

1. **Find $A^\top A$.** Each entry dots two columns of $A$. The off-diagonal entries match because swapping the two vectors leaves a dot product unchanged.
   $$
   \begin{aligned}
   (1,1,1)\cdot(1,1,1)&=3 &&\text{first column with itself}\\
   (1,1,1)\cdot(-1,0,1)&=-1+0+1 &&\text{multiply matching entries}\\
   &=0 &&\text{add the products}\\
   (-1,0,1)\cdot(-1,0,1)&=2 &&\text{second column with itself}\\
   A^\top A&=\begin{bmatrix}3&0\\0&2\end{bmatrix} &&\text{place the four dot products}
   \end{aligned}
   $$

2. **Find $A^\top b$.** Each entry dots one column of $A$ with $b$.
   $$A^\top b=\begin{bmatrix}1+3+2\\-1+0+2\end{bmatrix}=\begin{bmatrix}6\\1\end{bmatrix}$$

3. **Solve the normal equations.** The zeros leave one unknown per row.
   $$
   \begin{aligned}
   3c&=6 &&\text{read the first row}\\
   c&=2 &&\text{divide by three}\\
   2m&=1 &&\text{read the second row}\\
   m&=0.5 &&\text{divide by two}
   \end{aligned}
   $$

4. **Find the errors.** First find the line's height at each time, then subtract those fitted values from $b=(1,3,2)$.
   $$
   \begin{aligned}
   A\hat x&=(2-0.5,\;2,\;2+0.5) &&\text{put each time into the line}\\
   &=(1.5,2,2.5) &&\text{work out the fitted heights}\\
   e&=(1-1.5,\;3-2,\;2-2.5) &&\text{subtract from the measurements}\\
   &=(-0.5,1,-0.5) &&\text{work out the errors}
   \end{aligned}
   $$

5. **Check that $e$ is orthogonal to both columns.** Each column's dot product with the error must be zero.
   $$
   \begin{aligned}
   (1,1,1)\cdot e&=-0.5+1-0.5 &&\text{multiply by the first column's entries}\\
   &=0 &&\text{add the products}\\
   (-1,0,1)\cdot e&=0.5+0-0.5 &&\text{multiply by the second column's entries}\\
   &=0 &&\text{add the products}\\
   A^\top e&=\begin{bmatrix}0\\0\end{bmatrix} &&\text{stack the two checks}
   \end{aligned}
   $$

The best line is $y=2+0.5t$. To see what happens if we make it steeper while keeping the same height at $t=0$, try $y=2+t$:
$$
\begin{aligned}
\text{best line's sum}&=(-0.5)^2+1^2+(-0.5)^2 &&\text{square its errors}\\
&=0.25+1+0.25 &&\text{work out the squares}\\
&=1.5 &&\text{add them}\\
\text{other line's errors}&=(1-1,\;3-2,\;2-3) &&\text{subtract its fitted heights}\\
&=(0,1,-1) &&\text{work out the differences}\\
\text{other line's sum}&=0^2+1^2+(-1)^2 &&\text{square its errors}\\
&=2 &&\text{add the squares}
\end{aligned}
$$
The steeper line hits the first reading exactly, yet its total squared error goes up from $1.5$ to $2$. In the plot, each red gap shows one entry of $e$. Stack the three gaps as coordinates to picture $e$ in prediction space: that's where the right angle lives.

### When several lines fit just as well

Picture a triangle in prediction space with corners at $b$, the fitted prediction $A\hat x$, and any other prediction in the plane. The side from $A\hat x$ to the other prediction lies in the plane. It's a combination of the two columns, so its dot product with $e$ is zero. The right angle is therefore at $A\hat x$. The side within the plane adds a positive squared length to the squared error, just as the stretch from $q$ to $p$ did in step 1. So only one prediction vector is closest.

Does that vector tell us which line to use? It does when the columns of $A$ are independent, meaning the rank equals the number of columns. Then only one combination of the columns gives those predictions. To see how that can fail, keep the same server delays of $1$, $3$ and $2$ milliseconds but suppose the three requests all arrived at $t=1$. Each line now predicts the same delay for all three requests. Can the data still tell us the slope?

1. **Write the new matrix.** Each row is $(1,1)$ because the line predicts $c+m$ at $t=1$. Both columns are the same, so there is just one independent column.
   $$A=\begin{bmatrix}1&1\\1&1\\1&1\end{bmatrix}$$

2. **Build the normal equations.** The two columns both contain three ones. Their dot product is $3$, and the dot product of either column with the readings is $1+3+2=6$.
   $$\begin{bmatrix}3&3\\3&3\end{bmatrix}\begin{bmatrix}c\\m\end{bmatrix}=\begin{bmatrix}6\\6\end{bmatrix}$$

3. **Read the one equation.** Both rows say $3c+3m=6$. Divide by $3$ to find the predicted delay at $t=1$.
   $$c+m=2$$

This delay is the **mean**: add the three delays and divide by their count, giving $(1+3+2)/3=2$. The lines $y=2$ and $y=1+t$ both pass through $(1,2)$. Every line through that point gives the same predictions and squared errors, so the measurements at that single time leave the slope undetermined.

**Problem 1**

What does a least-squares fit choose?

- The line through the first and the last data points.
- The unknowns that make the plain sum of the errors smallest.
- The unknowns that make every error exactly zero.
- The unknowns that make the sum of squared errors smallest.

**Problem 2**

In the worked example fitting $y=c+mt$ to $(-1,1)$, $(0,3)$ and $(1,2)$, why do we solve $A^\top A\hat x=A^\top b$ instead of $Ax=b$?

- Multiplying by $A^\top$ drops the middle point, which leaves two equations in two unknowns.
- The normal equations make every error zero, which $Ax=b$ can't do for three points.
- $Ax=b$ has no solution here, and the normal equations give the $\hat x$ whose error is orthogonal to both columns.
- Both have the same solution, and $A^\top A$ is $2\times2$, so the normal equations are just quicker.

## Key takeaways

- Two vectors are orthogonal when their dot product is zero. The projection of $x$ onto the line through $u$ is $p=\frac{u^\top x}{u^\top u}u$, the closest point on that line to $x$, and the leftover $x-p$ is orthogonal to $u$.
- Vectors are orthonormal when each has length 1 and every pair is orthogonal. A square matrix $Q$ with orthonormal columns is an orthogonal matrix, so $Q^\top Q=I$ and $Q^{-1}=Q^\top$.
- When $Ax=b$ has no solution, least squares finds the closest $A\hat x$ to $b$. The error $b-A\hat x$ is orthogonal to every column of $A$, which gives the normal equations $A^\top A\hat x=A^\top b$, and $\hat x$ makes the sum of squared errors as small as possible.
- The best line is unique when the rank of $A$ equals the number of columns. If all requests arrive at the same time, any line that predicts their mean delay at that time gives the same sum of squared errors.

**Next:** The eigenvalues and SVD lesson looks for the directions a matrix only stretches, and describes any matrix using two orthogonal matrices and a stretch.

---

# What a learner starting Orthogonality and projections (orthogonality-projections) has been taught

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
