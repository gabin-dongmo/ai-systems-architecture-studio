# Lines, planes and hyperplanes

## Two ways to describe a line

You can describe a line by explaining how to walk along it. Or you can give a test that says whether a point is on it.

Both descriptions matter. The first makes points easy to produce. The second makes them easy to check. Much of Part 2 is about turning the second kind into the first.

In this lesson we treat a point as the vector that leads to it from the origin.

## Start at a point and walk

Choose a point $\mathbf p$ and a nonzero **direction** $\mathbf d$. Every point of the line has the form

$$\mathbf x = \mathbf p + t\mathbf d$$

where $t$ is any real number. This is the **parametric form**, and $t$ is the **parameter**.

Think of $t$ as time. At $t = 0$ you are at $\mathbf p$. At $t = 1$ you have moved by $\mathbf d$. Negative values take you backwards.

Move $t$ first. Then drag $\mathbf p$ and $\mathbf d$ and see which one shifts the line and which one turns it.

## The line through two points

Two different points $\mathbf p$ and $\mathbf q$ determine a line. The direction is the walk from one to the other, so $\mathbf d = \mathbf q - \mathbf p$.

For the points $(-2, 1)$ and $(2, 3)$:

$$\mathbf x = \begin{bmatrix} -2 \\ 1 \end{bmatrix} + t\begin{bmatrix} 4 \\ 2 \end{bmatrix}$$

A line has many parametric forms. You could start at another point on it, or use any nonzero multiple of the direction. For instance, $\begin{bmatrix} 2 \\ 1 \end{bmatrix}$ would do just as well here.

## A test for being on the line

Choose a nonzero vector $\mathbf n$ perpendicular to the line. It is called a **normal vector**. If $\mathbf p$ is on the line, then $\mathbf x$ is on it exactly when the walk from $\mathbf p$ to $\mathbf x$ is perpendicular to $\mathbf n$:

$$\mathbf n \cdot (\mathbf x - \mathbf p) = 0$$

Expand and write $c$ for the number $\mathbf n \cdot \mathbf p$:

$$\mathbf n \cdot \mathbf x = c$$

This is the **normal form**. In the plane, with $x$ and $y$ for the components of $\mathbf x$, it is the familiar equation $n_1x + n_2y = c$.

So the coefficients in an equation such as $x + 2y = 4$ are not just numbers. They are the components of an arrow perpendicular to the line. Try it below.

## From one form to the other

Take the line through $\begin{bmatrix} 1 \\ 2 \end{bmatrix}$ with direction $\begin{bmatrix} 3 \\ 1 \end{bmatrix}$.

In the plane there is a shortcut for a normal vector. Swap the components of the direction and change one sign: $\mathbf n = \begin{bmatrix} -1 \\ 3 \end{bmatrix}$. It works because $3 \cdot (-1) + 1 \cdot 3 = 0$.

Then $c = \mathbf n \cdot \mathbf p = -1 + 6 = 5$, so the line is

$$-x + 3y = 5$$

Check with a second point. At $t = 1$ the line passes through $(4, 3)$, and $-4 + 9 = 5$.

## Planes in space

In $\mathbb R^3$, one direction gives a line. To fill out a plane you need two directions $\mathbf u$ and $\mathbf v$ that do not lie on the same line:

$$\mathbf x = \mathbf p + s\mathbf u + t\mathbf v$$

If $\mathbf p = \mathbf 0$, this is the span of $\mathbf u$ and $\mathbf v$ from lesson 1.2. In general it is that span, moved so that it passes through $\mathbf p$.

The test looks just as it did before: $\mathbf n \cdot \mathbf x = c$. For the plane through $(1, 0, 2)$ with normal vector $\begin{bmatrix} 2 \\ -1 \\ 3 \end{bmatrix}$:

$$2x - y + 3z = 2 \cdot 1 - 0 + 3 \cdot 2 = 8$$

Notice what changed. In $\mathbb R^2$ one equation gives a line. In $\mathbb R^3$ one equation gives a *plane*. A line in space needs two equations.

## How far is a point from a line?

To get from a point $\mathbf q$ to the line $\mathbf n \cdot \mathbf x = c$ as directly as possible, walk along $\mathbf n$. After walking $t\mathbf n$ you are on the line when

$$\mathbf n \cdot (\mathbf q + t\mathbf n) = c \qquad t = \frac{c - \mathbf n \cdot \mathbf q}{\lVert \mathbf n \rVert^2}$$

The length of that walk is $|t| \lVert \mathbf n \rVert$, so

$$\text{distance} = \frac{|\mathbf n \cdot \mathbf q - c|}{\lVert \mathbf n \rVert}$$

**Example.** For the line $3x + 4y = 10$ and the point $(5, 5)$, the distance is $\frac{|15 + 20 - 10|}{5} = 5$.

**Why no other route is shorter.** Let $\mathbf f$ be the point where this walk lands, and let $\mathbf x$ be any point on the line. Then $\mathbf q - \mathbf f$ is a multiple of $\mathbf n$, and $\mathbf f - \mathbf x$ runs along the line, so they are orthogonal. By Pythagoras,

$$\lVert \mathbf q - \mathbf x \rVert^2 = \lVert \mathbf q - \mathbf f \rVert^2 + \lVert \mathbf f - \mathbf x \rVert^2 \ge \lVert \mathbf q - \mathbf f \rVert^2$$

So $\mathbf f$ is the closest point. The same formula gives the distance to a plane in $\mathbb R^3$.

## Proof: which lines are spans?

**Claim.** Let $L$ be the line of all points $\mathbf p + t\mathbf d$, with $\mathbf d \ne \mathbf 0$. Then $L$ contains $\mathbf 0$ if and only if $L = \operatorname{span}\{\mathbf d\}$.

"If and only if" makes two claims, one in each direction. We prove them separately.

**If $L$ is the span, it contains $\mathbf 0$.** Every span contains $\mathbf 0$, so this direction is immediate.

**If $L$ contains $\mathbf 0$, it is the span.** Suppose $\mathbf 0 = \mathbf p + t_0\mathbf d$ for some number $t_0$. Then $\mathbf p = -t_0\mathbf d$, and every point of $L$ is

$$\mathbf p + t\mathbf d = (t - t_0)\mathbf d$$

So every point of $L$ is a multiple of $\mathbf d$. In the other direction, any multiple $s\mathbf d$ is on $L$, because we can choose $t = s + t_0$. The two sets are equal. This completes the proof.

Lines through the origin are the ones that linear algebra treats as basic. In Part 5 they become examples of *subspaces*. Other lines are shifted copies of them.

## Hyperplanes, and what comes next

In $\mathbb R^n$, the set of all $\mathbf x$ with $\mathbf n \cdot \mathbf x = c$, where $\mathbf n \ne \mathbf 0$, is called a **hyperplane**. In $\mathbb R^2$ it is a line and in $\mathbb R^3$ it is a plane. In $\mathbb R^{50}$ it is something flat with 49 dimensions, a statement that Part 5 will make precise.

Now write two equations at once:

$$x + 2y = 4 \qquad 3x - y = 5$$

A solution is a point on both lines. So solving a **system of linear equations** means finding where hyperplanes meet. Two lines in the plane can cross at one point, be parallel and never meet, or be the same line. That gives one solution, none, or infinitely many.

That is where Part 2 begins.

## What to keep

- Parametric form: $\mathbf x = \mathbf p + t\mathbf d$. It produces points.
- Normal form: $\mathbf n \cdot \mathbf x = c$. It tests points. The coefficients are the components of a normal vector.
- A plane in $\mathbb R^3$ needs two directions, or one equation.
- The distance from $\mathbf q$ to $\mathbf n \cdot \mathbf x = c$ is $\frac{|\mathbf n \cdot \mathbf q - c|}{\lVert \mathbf n \rVert}$.
- A line is a span exactly when it passes through the origin.
- To prove "if and only if", prove both directions.

This is the last lesson of Part 1. Before you move on, try its checkpoint in the Course map without notes.
