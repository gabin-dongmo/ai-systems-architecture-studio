# Dot products, length and angle

## Two questions about arrows

So far you can add and scale arrows. You cannot yet say how *long* one is, or what *angle* two of them make.

One small calculation answers both questions. It is called the **dot product**, and it also works in spaces that nobody can draw.

You will need the theorem of Pythagoras, square roots, and the idea of the cosine of an angle. The cosine is explained again when it appears.

## Length

Look at the vector with components 3 and 4. Its arrow is the long side of a right triangle whose other sides have lengths 3 and 4. By Pythagoras, its length is $\sqrt{3^2 + 4^2} = \sqrt{25} = 5$.

The **length** of a vector, also called its **norm**, is written with double bars:

$$\lVert \mathbf v \rVert = \sqrt{v_1^2 + v_2^2}$$

In $\mathbb R^n$ we use the same pattern with all the components:

$$\lVert \mathbf v \rVert = \sqrt{v_1^2 + v_2^2 + \cdots + v_n^2}$$

A sum of squares is never negative, so the square root always exists. The length is zero only when every component is zero.

## Unit vectors

A **unit vector** has length 1. It records a direction and nothing else.

To turn a nonzero vector into a unit vector with the same direction, divide it by its length:

$$\mathbf u = \frac{1}{\lVert \mathbf v \rVert} \mathbf v$$

For the vector with components 3 and 4, the length is 5, so the unit vector has components $\frac{3}{5}$ and $\frac{4}{5}$. Check: $\frac{9}{25} + \frac{16}{25} = 1$.

## The dot product

Multiply matching components, then add:

$$\begin{bmatrix} 2 \\ 1 \end{bmatrix} \cdot \begin{bmatrix} 3 \\ 4 \end{bmatrix} = 2 \cdot 3 + 1 \cdot 4 = 10$$

In $\mathbb R^n$:

$$\mathbf v \cdot \mathbf w = v_1w_1 + v_2w_2 + \cdots + v_nw_n$$

The result is a number, not a vector. Three rules follow from the rules of ordinary arithmetic:

- $\mathbf v \cdot \mathbf w = \mathbf w \cdot \mathbf v$
- $\mathbf u \cdot (\mathbf v + \mathbf w) = \mathbf u \cdot \mathbf v + \mathbf u \cdot \mathbf w$
- $(c\mathbf v) \cdot \mathbf w = c(\mathbf v \cdot \mathbf w)$

Now take the dot product of a vector with itself. You get $v_1^2 + v_2^2$, which is the length squared:

$$\mathbf v \cdot \mathbf v = \lVert \mathbf v \rVert^2$$

Keep this one close. It lets you replace a question about length with algebra.

## What the sign tells you

Drag the vectors and compare the dot product with the angle. Look for the moment when the dot product changes sign.

- Positive: the angle is less than $90$ degrees.
- Zero: the vectors are perpendicular.
- Negative: the angle is more than $90$ degrees.

The purple arrow is the shadow of $\mathbf w$ on the line through $\mathbf v$. We will calculate it soon.

## Where the angle comes from

In a right triangle, the **cosine** of an angle is the side next to it divided by the longest side. It goes from 1 at $0$ degrees, through 0 at $90$ degrees, to $-1$ at $180$ degrees.

Draw $\mathbf v$ and $\mathbf w$ from the origin with angle $\theta$ between them. The third side of the triangle is $\mathbf w - \mathbf v$. We find its squared length in two ways.

**By algebra**, using the rules for the dot product:

$$\lVert \mathbf w - \mathbf v \rVert^2 = (\mathbf w - \mathbf v) \cdot (\mathbf w - \mathbf v) = \lVert \mathbf w \rVert^2 - 2\,\mathbf v \cdot \mathbf w + \lVert \mathbf v \rVert^2$$

**By geometry**, using the law of cosines, which extends Pythagoras to any triangle:

$$\lVert \mathbf w - \mathbf v \rVert^2 = \lVert \mathbf w \rVert^2 - 2\lVert \mathbf v \rVert \lVert \mathbf w \rVert \cos\theta + \lVert \mathbf v \rVert^2$$

Both are correct, so the middle terms must match:

$$\mathbf v \cdot \mathbf w = \lVert \mathbf v \rVert \lVert \mathbf w \rVert \cos\theta$$

Lengths are positive for nonzero vectors, so the sign of the dot product is the sign of $\cos\theta$. That explains the experiment.

## Calculate an angle

Find the angle between $\begin{bmatrix} 1 \\ 0 \end{bmatrix}$ and $\begin{bmatrix} 1 \\ 1 \end{bmatrix}$.

The dot product is 1. The lengths are 1 and $\sqrt{2}$. So

$$\cos\theta = \frac{1}{1 \cdot \sqrt{2}} = \frac{1}{\sqrt{2}}$$

The angle with that cosine is $45$ degrees, which agrees with a sketch.

Vectors whose dot product is zero are called **orthogonal**, another word for perpendicular. The zero vector is counted as orthogonal to everything.

## The shadow of one vector on another

Let $\mathbf v$ be nonzero. The shadow of $\mathbf w$ on the line through $\mathbf v$ is called its **projection**. It lies on that line, so it equals $c\mathbf v$ for some $c$. What is left over, $\mathbf w - c\mathbf v$, has to be perpendicular to $\mathbf v$:

$$\mathbf v \cdot (\mathbf w - c\mathbf v) = 0$$

Expand to get $\mathbf v \cdot \mathbf w - c\,(\mathbf v \cdot \mathbf v) = 0$, and solve:

$$c = \frac{\mathbf v \cdot \mathbf w}{\mathbf v \cdot \mathbf v}$$

**Example.** Let $\mathbf v = \begin{bmatrix} 2 \\ 1 \end{bmatrix}$ and $\mathbf w = \begin{bmatrix} 1 \\ 3 \end{bmatrix}$. Then $\mathbf v \cdot \mathbf w = 5$ and $\mathbf v \cdot \mathbf v = 5$, so $c = 1$ and the projection is $\mathbf v$ itself. The rest is $\begin{bmatrix} -1 \\ 2 \end{bmatrix}$, and its dot product with $\mathbf v$ is $-2 + 2 = 0$.

Those are the starting vectors in the experiment, so you can go back and see it.

## A proof that works in every dimension

**Claim (Cauchy–Schwarz inequality).** For all $\mathbf v, \mathbf w \in \mathbb R^n$, $|\mathbf v \cdot \mathbf w| \le \lVert \mathbf v \rVert \lVert \mathbf w \rVert$.

**Proof.** If $\mathbf v = \mathbf 0$, both sides are 0 and the claim holds.

Now suppose $\mathbf v \ne \mathbf 0$. Let $c = \frac{\mathbf v \cdot \mathbf w}{\mathbf v \cdot \mathbf v}$, the number from the projection. A squared length is never negative, so

$$0 \le \lVert \mathbf w - c\mathbf v \rVert^2 = \lVert \mathbf w \rVert^2 - 2c\,(\mathbf v \cdot \mathbf w) + c^2 \lVert \mathbf v \rVert^2$$

Put in the value of $c$. The last two terms combine:

$$0 \le \lVert \mathbf w \rVert^2 - \frac{(\mathbf v \cdot \mathbf w)^2}{\lVert \mathbf v \rVert^2}$$

Multiply by $\lVert \mathbf v \rVert^2$, which is positive, and rearrange:

$$(\mathbf v \cdot \mathbf w)^2 \le \lVert \mathbf v \rVert^2 \lVert \mathbf w \rVert^2$$

Take square roots of both sides. This completes the proof.

We never used a picture, so the result holds in $\mathbb R^{50}$ too. It says that $\frac{\mathbf v \cdot \mathbf w}{\lVert \mathbf v \rVert \lVert \mathbf w \rVert}$ is always between $-1$ and $1$. That is exactly what a cosine needs, so we can *define* angles in any dimension by the same formula.

## What to keep

- The length of $\mathbf v$ is $\sqrt{\mathbf v \cdot \mathbf v}$.
- The dot product multiplies matching components and adds. The result is a number.
- $\mathbf v \cdot \mathbf w = \lVert \mathbf v \rVert \lVert \mathbf w \rVert \cos\theta$, and it is zero exactly when the vectors are orthogonal.
- The projection of $\mathbf w$ onto a nonzero $\mathbf v$ is $c\mathbf v$ with $c = \frac{\mathbf v \cdot \mathbf w}{\mathbf v \cdot \mathbf v}$.
- To prove something about lengths, square them and use the rules of the dot product.

The Cauchy–Schwarz proof is the hardest argument so far. If it felt slow, write it out once by hand and come back to it tomorrow.
