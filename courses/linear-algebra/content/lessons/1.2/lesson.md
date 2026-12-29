# Linear combinations and span

## One question behind the whole subject

You can scale vectors and add them. So take a few vectors and ask: **which other vectors can you build from them?**

This question comes back throughout the course. Solving a system of equations, finding a basis and describing the output of a matrix are all versions of it.

## Linear combinations

Take two vectors $\mathbf v$ and $\mathbf w$ and two scalars $a$ and $b$. The vector

$$a\mathbf v + b\mathbf w$$

is a **linear combination** of $\mathbf v$ and $\mathbf w$. The scalars are its **coefficients**. They may be negative, fractional or zero.

With more vectors, keep adding: $c_1\mathbf v_1 + c_2\mathbf v_2 + \cdots + c_k\mathbf v_k$ is a linear combination of $\mathbf v_1, \ldots, \mathbf v_k$.

For example, with $a = 2$ and $b = 3$:

$$2\begin{bmatrix} 1 \\ 0 \end{bmatrix} + 3\begin{bmatrix} 0 \\ 1 \end{bmatrix} = \begin{bmatrix} 2 \\ 3 \end{bmatrix}$$

## Hunt for a combination

Here the two vectors are fixed and you control only the coefficients. Try to land on the target.

Watch how the path is made: first some amount of $\mathbf v$, then some amount of $\mathbf w$. Changing $a$ moves the finish parallel to $\mathbf v$. Changing $b$ moves it parallel to $\mathbf w$.

Find it by hand before reading on.

## Find the coefficients with algebra

Now find the same coefficients without guessing. We want

$$a\begin{bmatrix} 2 \\ 1 \end{bmatrix} + b\begin{bmatrix} -1 \\ 1 \end{bmatrix} = \begin{bmatrix} 4 \\ -1 \end{bmatrix}$$

Two vectors are equal when each pair of components is equal, so this one vector equation is really two number equations:

$$2a - b = 4 \qquad a + b = -1$$

Add them. The $b$ terms cancel and leave $3a = 3$, so $a = 1$. Then the second equation gives $b = -2$.

Check: $1$ times $\mathbf v$ plus $-2$ times $\mathbf w$ has components $2 + 2 = 4$ and $1 - 2 = -1$. It works.

So "is this vector a combination of those?" is the same question as "does this system of equations have a solution?" Part 2 of the course gives a method for every such system.

## Span

Collect *every* linear combination of $\mathbf v$ and $\mathbf w$ into one set. That set is their **span**:

$$\operatorname{span}\{\mathbf v, \mathbf w\} = \{\, a\mathbf v + b\mathbf w \mid a, b \in \mathbb R \,\}$$

Read the right side as "all vectors of the form $a\mathbf v + b\mathbf w$, where $a$ and $b$ are real numbers".

The span of a single vector $\mathbf v$ is the set of its multiples. If $\mathbf v$ is not zero, that is the line through the origin and $\mathbf v$, as you saw in the scaling experiment.

Every span contains $\mathbf 0$, because you can choose all the coefficients to be zero.

## Plane, line or point

Drag the two vectors and watch their span, shown by the shading. For two vectors in $\mathbb R^2$ there are three outcomes:

- If the arrows point along different lines, the span is the whole plane.
- If both lie on one line through the origin, and at least one is not zero, the span is that line.
- If both are zero, the span is the single point $\mathbf 0$.

In the second case one of the vectors adds nothing new. Later this will be called **linear dependence**.

## Proof that two vectors reach the whole plane

The experiment suggests that $\begin{bmatrix} 2 \\ 1 \end{bmatrix}$ and $\begin{bmatrix} -1 \\ 1 \end{bmatrix}$ span $\mathbb R^2$. To prove it, we must reach *every* vector, so we start with an arbitrary one.

**Proof.** Let $x$ and $y$ be any real numbers. We need $a$ and $b$ with

$$2a - b = x \qquad a + b = y$$

Adding gives $3a = x + y$, so $a = \frac{x + y}{3}$. Then $b = y - a = \frac{2y - x}{3}$.

These values work. The first component is

$$2a - b = \frac{2x + 2y - 2y + x}{3} = \frac{3x}{3} = x$$

and the second is

$$a + b = \frac{x + y + 2y - x}{3} = \frac{3y}{3} = y$$

So every vector in $\mathbb R^2$ is a linear combination of the two, and their span is $\mathbb R^2$. This completes the proof.

The proof gives more than a yes. It is a recipe for the coefficients. Put $x = 4$ and $y = -1$ into it and you get $a = 1$ and $b = -2$ again.

## Proof that a multiple adds nothing

**Claim.** If $\mathbf w = k\mathbf v$ for some scalar $k$, then $\operatorname{span}\{\mathbf v, \mathbf w\} = \operatorname{span}\{\mathbf v\}$.

Two sets are equal when each is contained in the other. So this proof has two halves, and you will use the pattern many times.

**Everything in the left set is in the right set.** Take any $a\mathbf v + b\mathbf w$. Since $\mathbf w = k\mathbf v$,

$$a\mathbf v + b\mathbf w = a\mathbf v + bk\mathbf v = (a + bk)\mathbf v$$

This is a multiple of $\mathbf v$, so it is in $\operatorname{span}\{\mathbf v\}$.

**Everything in the right set is in the left set.** Take any $a\mathbf v$. It equals $a\mathbf v + 0\mathbf w$, so it is in $\operatorname{span}\{\mathbf v, \mathbf w\}$.

Both halves hold, so the sets are equal. This completes the proof.

## What to keep

- A linear combination of vectors is a sum of scalar multiples of them.
- The span is the set of all linear combinations.
- Asking whether a vector is in a span means asking whether a system of equations has a solution.
- Two vectors in $\mathbb R^2$ span the plane, a line or only the origin.
- To prove that vectors span a space, start with an arbitrary target and find the coefficients.
- To prove that two sets are equal, show that each is contained in the other.

In $\mathbb R^3$ the same idea gives a new shape. Two vectors that lie on different lines span a flat plane through the origin, and you need a third direction to fill space.
