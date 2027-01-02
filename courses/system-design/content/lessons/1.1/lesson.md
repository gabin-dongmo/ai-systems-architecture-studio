# From a request to numbers and a first design

## What changes when you become the architect

As a developer, you usually receive a problem that someone has already shaped. As an architect, you receive a sentence:

*"We want to sell concert tickets online."*

Nobody tells you how many servers to use, which database to pick or what may break. Your job is to ask the questions that decide those things, and then to choose the **simplest design that meets the answers**.

This course follows one system from that sentence to a design you could defend in front of a review board. It is a ticket shop called **Encore**. Tickets are a good teacher: most days are quiet, a famous band makes a day terrible, and selling the same seat twice is unforgivable.

By the end of this lesson you will have requirements, numbers and a first design, in that order.

## Ask before you draw

There are two kinds of requirement.

**Functional requirements** say what the system does: search events, choose a seat, pay, receive a ticket.

**Quality attributes** say how well it must do it. They shape the architecture far more, and people rarely mention them unless you ask:

- **Load.** How many people, and when do they arrive?
- **Response time.** How fast must each action feel?
- **Availability.** What does an hour of downtime cost?
- **Consistency.** Which facts must never be wrong, even for a second?
- **Security and privacy.** Whose data is it, and who may see it?
- **Cost.** What may this spend per month, and who pays?

A quality attribute is useful only when you can test it. "The site must be fast" starts an argument. This one ends it:

*During a sale with 60,000 people, 95% of seat searches answer within 300 ms.*

It names the situation, the action, the share of requests and the limit. Write yours the same way.

Now ask which answers differ **inside** the system. In Encore, an event description may be a minute old and nobody is hurt. A seat may never be sold twice. Two parts of one product can need opposite designs.

## Estimate in five minutes

You do not need precise numbers. You need to know whether the answer is 5, 500 or 50,000, because each leads to a different design.

Encore's owners tell you:

- 300,000 visits on an ordinary day, with about 12 requests each
- an evening peak about 5 times the average
- 10,000 orders per day
- about 1 MB of images per visit

A day has 86,400 seconds. So the average is 300,000 × 12 ÷ 86,400, or about **42 requests per second**. At the peak it is about 208. A few ordinary servers can carry that.

Use the experiment to see which inputs matter. Then look at the data sent per month. Most of it is images, and your application should not be the one sending them.

Storage is smaller than people expect. 10,000 orders of 2 KB add 20 MB per day, about 7 GB per year. **You do not need a special database for that**, however impressive one would look on the diagram.

## The average hides the worst five minutes

Then you ask one more question: *what is the busiest moment you can imagine?*

"When a big band goes on sale, 60,000 people arrive in about five minutes."

That is 60,000 × 12 ÷ 300, or **2,400 requests per second**. It is nearly 60 times the average, and it happens exactly when the business earns its money.

If you had designed for the daily average, the system would have worked every day except the ones that matter.

So Encore has two different problems:

1. An ordinary shop that is mostly read from and rarely busy.
2. A short, predictable rush toward a few hundred rows in one database table.

You know the date of the rush in advance, which is a gift. Extra servers can be running before the doors open. But more servers will not help if all of them wait for the same seats in the same database. Parts 3 and 4 return to that.

The habit to keep: **ask for the peak, ask how long it lasts and ask whether you can see it coming.**

## Follow one request

Before you choose components, learn where time goes. Step through four requests for the same event page. The times are typical values, rounded to keep the arithmetic easy.

Two facts explain most of what you will see:

- **Distance costs time, and you pay it per round trip.** A new secure connection usually needs one round trip for TCP, one for TLS 1.3 and one for the request itself. HTTP/3 saves one of them. Faster servers save none of them.
- **Calls made one after another add up.** Twelve quick queries become one slow page if each has to travel far.

## The first design

Now draw, and give every box a reason that comes from a number or a requirement.

1. **Content delivery network (CDN).** Keeps copies of images and public pages close to visitors. *Reason: 9 TB of images per month, and distant visitors.*
2. **Object storage.** Holds the original images and ticket PDFs. *Reason: cheap, durable, and keeps files out of the database.*
3. **Load balancer.** Spreads requests over healthy servers. *Reason: more than one server at the peak, and one may fail.*
4. **Application, as containers that keep no state.** Any copy can answer any request. *Reason: you can add copies before a sale and remove them after it.*
5. **Relational database.** Holds events, seats and orders. *Reason: small data, and a seat must be sold exactly once. Transactions are made for that.*

The cloud rents you each of these boxes. The names differ, and the ideas do not:

- **CDN:** AWS CloudFront, Azure Front Door, Google Cloud CDN
- **Object storage:** Amazon S3, Azure Blob Storage, Google Cloud Storage
- **Load balancer:** AWS Application Load Balancer, Azure Application Gateway, Google Cloud Load Balancing
- **Containers:** Amazon ECS on Fargate, Azure Container Apps, Google Cloud Run
- **Relational database:** Amazon RDS, Azure Database for PostgreSQL, Google Cloud SQL

This course uses AWS for its worked examples and names the Azure equivalent, since you know .NET. Learn what each box is for, and changing provider becomes a matter of reading documentation.

## What you left out is part of the design

There is no message queue, no cache server, no microservices and no Kubernetes. Each solves a real problem. **None of your numbers shows that problem yet.**

Every component you add must be paid for, secured, monitored, upgraded and understood at three in the morning. So write down what you left out and what would change your mind:

- *Cache: when the same database reads cause more than half of its load.*
- *Queue: when sending tickets by email slows down the checkout.*
- *Separate services: when two teams block each other's releases.*

An experienced reviewer will ask about the boxes that are missing. Now you have an answer.

## Your turn

Open a terminal in this course's folder. You need Node.js 20 or newer.

Open `labs/1.1/exercise.mjs` and fill in the four functions. They turn a product brief into load, servers and storage. Then check your work:

```sh
node labs/1.1/check.mjs
```

All seven checks fail before you start. A solution is in `labs/1.1/solution.mjs`.

Afterward, do the last problem in Practice. It asks for the same steps on a system of your own, and it is the most valuable exercise in this lesson.
