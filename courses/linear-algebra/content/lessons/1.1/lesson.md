# Vectors: arrows and lists of numbers

## What you will learn

Linear algebra starts with one kind of object, the **vector**, and two things you can do with it: add and scale. Almost everything later in the course is built from those two operations.

By the end of this lesson you will be able to read a vector as a list of numbers and as an arrow, add and scale vectors both ways, and follow your first proof.

You need ordinary arithmetic with negative numbers. Nothing else is assumed.

## A list where order matters

A vector in the plane is an ordered pair of numbers. We write it as a column:

$$\mathbf v = \begin{bmatrix} 3 \\ 2 \end{bmatrix}$$

The numbers 3 and 2 are its **components**. Order matters, so this is a different vector from the one with 2 on top and 3 below.

The set of all such pairs of real numbers is called $\mathbb R^2$, read "R two". The symbol $\in$ means "is in", so $\mathbf v \in \mathbb R^2$ says that $\mathbf v$ is one of these pairs. Vectors are printed in bold. By hand, people usually write $\vec v$ instead.

## The same vector as an arrow

Now read the components as directions for a walk. The first number says how far to go right, and the second says how far to go up. A negative number means left or down.

The arrow from start to finish is the vector. Drag the tip below and watch the two components change.

The arrow is drawn from the origin, the point where the axes cross. That is only a convention. The same walk started somewhere else is still the same vector, because a vector records a *movement*, not a place.

## Adding vectors

Make one walk, then the other. The total walk is the **sum**. In numbers, add matching components:

$$\begin{bmatrix} 3 \\ 1 \end{bmatrix} + \begin{bmatrix} 1 \\ 3 \end{bmatrix} = \begin{bmatrix} 3 + 1 \\ 1 + 3 \end{bmatrix} = \begin{bmatrix} 4 \\ 4 \end{bmatrix}$$

In the picture, slide $\mathbf w$ so that it starts at the tip of $\mathbf v$. The sum runs from the origin to the place where you finish.

The dashed arrows show both orders: $\mathbf v$ first, or $\mathbf w$ first. They meet at the same corner of a parallelogram.

## Scaling a vector

You can also multiply a vector by an ordinary number, called a **scalar** because it changes the scale. Multiply every component:

$$2 \begin{bmatrix} 2 \\ 1 \end{bmatrix} = \begin{bmatrix} 4 \\ 2 \end{bmatrix}$$

Move the slider and look for these cases:

- A scalar greater than 1 stretches the arrow.
- A scalar between 0 and 1 shrinks it.
- A negative scalar turns it around.
- The scalar 0 gives the **zero vector** $\mathbf 0$, the walk that goes nowhere.

Whatever you choose, the result stays on the line through the origin and $\mathbf v$. That observation is the start of the next lesson.

## Subtraction finds the way from one point to another

Subtracting $\mathbf v$ means adding $(-1)\mathbf v$. In components, subtract matching entries.

Suppose you stand at the tip of $\mathbf v$ and want to reach the tip of $\mathbf w$. The walk you need, call it $\mathbf d$, satisfies $\mathbf v + \mathbf d = \mathbf w$. So

$$\mathbf d = \mathbf w - \mathbf v$$

Remember it as *finish minus start*. To go from the point $(1, 4)$ to the point $(3, 1)$:

$$\begin{bmatrix} 3 \\ 1 \end{bmatrix} - \begin{bmatrix} 1 \\ 4 \end{bmatrix} = \begin{bmatrix} 2 \\ -3 \end{bmatrix}$$

Two to the right and three down. Sketch it to check.

## More than two components

Nothing about these rules needs exactly two numbers. A vector with three components lives in $\mathbb R^3$, which we can picture as space. A vector with $n$ components lives in $\mathbb R^n$:

$$\mathbf v = \begin{bmatrix} v_1 \\ v_2 \\ \vdots \\ v_n \end{bmatrix}$$

We cannot draw $\mathbb R^{50}$, but we can calculate in it with the same two rules. A list of 50 test scores is a vector in $\mathbb R^{50}$.

Vectors can be added only when they have the same number of components.

## Your first proof

You saw that $\mathbf v + \mathbf w$ and $\mathbf w + \mathbf v$ land on the same point. Dragging arrows checks some cases. A **proof** covers every case at once.

**Claim.** For all $\mathbf v, \mathbf w \in \mathbb R^2$, $\mathbf v + \mathbf w = \mathbf w + \mathbf v$.

**Proof.** Let $\mathbf v$ and $\mathbf w$ be any vectors in $\mathbb R^2$, with components $v_1, v_2$ and $w_1, w_2$. Then

$$\mathbf v + \mathbf w = \begin{bmatrix} v_1 + w_1 \\ v_2 + w_2 \end{bmatrix} = \begin{bmatrix} w_1 + v_1 \\ w_2 + v_2 \end{bmatrix} = \mathbf w + \mathbf v$$

The first and last steps use the definition of vector addition. The middle step uses the fact that real numbers can be added in either order. This completes the proof.

Notice the shape. We named *arbitrary* vectors, so the argument applies to all of them. We gave a reason for each step. And we turned a fact about vectors into a fact we already knew about numbers.

## What to keep

- A vector in $\mathbb R^n$ is an ordered list of $n$ real numbers. In the plane it is also an arrow.
- Add vectors by adding matching components. In a picture, place one arrow after the other.
- Multiply by a scalar by multiplying every component. The result stays on the same line through the origin.
- $\mathbf w - \mathbf v$ is the walk from the tip of $\mathbf v$ to the tip of $\mathbf w$.
- A proof about *all* vectors starts with arbitrary ones and justifies each step.

Finish the lesson to open the practice problems. Work through them on paper before you go on.
