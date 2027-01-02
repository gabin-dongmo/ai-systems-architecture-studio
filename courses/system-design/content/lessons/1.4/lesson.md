# Draw a design that others can read

## Your design is what others understand

You now have requirements, numbers and a plan for failure. All of it is in your head.

A design does its work when other people read it: the developer who builds it, the security officer who questions it, the manager who pays and the colleague who repairs it at night in two years. They will not have you beside them.

Most architecture diagrams fail this test. They show a cloud, some boxes, and lines that could mean anything. Everybody nods, and everybody has understood something different.

This lesson gives you a small set of rules for diagrams, and then a one-page document to put them in. At the end you will do all of Part 1 alone, from one sentence.

## One diagram, one question

The usual mistake is to put everything in one picture. The **C4 model**, created by Simon Brown, offers a simple cure: draw the system at different distances, like zooming in on a map. It has four levels, and most teams need only the first two.

1. **System context.** *Who uses it, and what does it depend on?* Your whole system is one box. Anyone can read this, including the manager.
2. **Containers.** *What are the running parts, and how do they talk?* Applications and data stores, with their technology. This is for developers and operators.
3. **Components.** The main parts inside one application. Draw it only when it helps.
4. **Code.** Classes. Your editor can show you these.

**Careful with one word.** In C4, a *container* is anything that runs or stores data: a web application, a mobile app, a database. It has nothing to do with Docker, which is an unfortunate coincidence.

There is one more picture, outside the four levels. The **deployment diagram** answers *where does each part run, and how many copies are there?* Load balancers, zones and standby databases belong there.

In lesson 1.1 we listed five boxes and mixed the last two kinds. That is fine for a first conversation. Now we separate them.

## Encore, four ways

Choose each diagram in turn. Start with "A first attempt" and write down everything you would have to ask its author. Then look at the other three.

On a narrow screen, scroll the diagram sideways.

## The rules

They fit on a card. Take it to your next review:

1. **The title says what kind of diagram it is**, and of which system.
2. **Every box says what it is, and what it does.** "Order service" is a name. "Takes orders and reserves seats" is a responsibility.
3. **Every application and data store names its technology.**
4. **Every line has one direction and a real label.** Write "sends tickets to buyers", not "uses". Point the arrow from the one who starts the conversation.
5. **Lines between parts name the protocol.** It decides what the network must allow, and what happens when the other side is slow.
6. **A key explains shapes, colors and line styles.** The picture must also work in black and white.
7. **If a box has no line, or a line has no label, something is missing.** Often it is a decision nobody has made yet.

The last rule is why drawing is part of designing. You cannot label a line that you have not thought about.

## Show one story in order

Boxes show structure. They do not show time. For the one or two actions that matter most, add the steps as a numbered list:

1. The buyer selects seats.
2. The web application marks them as held for 10 minutes, in one database transaction.
3. The web application asks the payment provider for a payment.
4. The provider confirms.
5. The web application marks the seats as sold and saves the order.
6. The web application asks the email provider to send the tickets.

Now read it again and stop after each step. *What if the system dies here?*

Between 4 and 5, the buyer has paid and has no ticket. Between 2 and 3, seats are blocked and nobody is buying. You found two serious problems with a numbered list, before anyone wrote code. Part 5 solves the first. The 10-minute limit solves the second.

This exercise finds more faults than any diagram. Do it every time.

## Keep the picture beside the code

A diagram in a slide deck is wrong within a few months. Keep it as **text** in the same repository as the code. Then it changes in the same pull request, and a reviewer can see that the picture no longer matches.

**Mermaid** is a common format. GitHub draws it automatically inside Markdown:

```text
flowchart LR
  buyer(["Ticket buyer"]) -->|"buys tickets"| web["Web application"]
  web -->|"saves orders, SQL"| db[("PostgreSQL")]
```

In the lab, a design is plain JavaScript data. One program checks it against the rules, and another turns it into Mermaid:

```sh
node labs/1.4/check.mjs
```

It reports eight faults in `labs/1.4/exercise.mjs`. Repair them. One is a line to a cache that the design does not contain. Decide whether to add the cache or remove the line, and remember lesson 1.1.

```sh
node labs/1.4/draw.mjs exercise
```

Paste the result into a Markdown file, in a code block marked `mermaid`, to see it drawn on GitHub.

The checker can tell you that a label is missing. It cannot tell you that a label is wrong. People do that.

## The one-page design

Put everything from Part 1 on one page:

```text
1. Problem        One paragraph. Who needs what, and why now
2. Requirements   Three to five, each one testable
3. Numbers        Average, peak, growth, and what you assumed
4. Diagrams       Context and containers. Deployment if it matters
5. Main story     The most important action, step by step
6. Failure        What happens when each part is gone
7. Decisions      Two or three, with the options you rejected
8. Left out       What you did not build, and what would change that
9. Open questions What you do not know yet, and who does
```

The last section earns you the most trust. An architect who writes "we have not measured this" is easier to believe about everything else.

One page is a limit, not a goal. If it does not fit, you are probably explaining how instead of why.

## Let people attack it

A **design review** is a meeting in which colleagues look for problems while they are still cheap. Three habits make it work:

- **Send the page a day before.** Use the meeting for questions, not for reading.
- **Ask for something specific.** "Is the 10-minute hold long enough?" gets better answers than "What do you think?"
- **Write down every objection, including those you reject**, with your reason. It will come back in six months, and you will have an answer.

Prepare for the questions that always come: *What happens when this part is down? What is the busiest moment? What does it cost? Why not something simpler? How do we go back if it fails?*

You have met all but two of them in this part. Cost is Part 8, and going back is Part 7.

## Finish Part 1

Do the last three problems in Practice. They take you from one sentence to a full one-page design for a new system, a bicycle rental service. Give yourself 45 minutes, and open the solution only when you have a complete page of your own.

It is deliberately different from Encore. If you find yourself copying Encore's diagram, go back to the numbers.
