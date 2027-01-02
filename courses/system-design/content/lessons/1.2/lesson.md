# Why systems slow down before they are full

## A puzzle

One copy of Encore has 4 workers. A worker could be a thread, a database connection or a processor core. Each request keeps one worker busy for 50 ms on average.

Each worker finishes 20 requests per second, so four finish **80 per second**. That is the **capacity**.

Now 76 requests arrive per second. That is below capacity, so every request should take about 50 ms. Right?

In practice, one request in twenty takes longer than three quarters of a second. Nothing is broken and no code is slow. This lesson explains why, and it will change how you read every dashboard.

## Three words and one law

- **Throughput** is how many requests finish per second.
- **Latency**, or response time, is how long one request takes, including waiting.
- **Utilization** is the share of time that the workers are busy. Here it is 76 ÷ 80, or 95%.

One law connects them. It is called **Little's law**, and it holds for any stable system:

```text
requests in progress = arrivals per second × seconds each one takes
```

If 100 requests arrive per second and each takes 0.2 seconds, then 20 are in progress at any moment. You need room for 20, whether that means threads, connections or memory.

Read it in the other direction too. If a payment provider slows down from 0.2 to 2 seconds, those 20 become 200. Your traffic did not change, and your connection pool is now empty. **A slow dependency can take you down more easily than a dead one**, because a dead one fails quickly.

## The curve

Requests do not arrive in a neat line. Sometimes three come together, and then none for a moment. Some need more work than others. When workers have spare time, they absorb the bursts. When they are nearly always busy, each burst has to wait for the previous one to clear.

Move the arrivals slider slowly from 40 to 80 and watch the point climb.

With 4 workers and 50 ms of work, 95% of requests finish within about:

- 157 ms when workers are 50% busy
- 237 ms at 80%
- 408 ms at 90%
- 776 ms at 95%

The step from 50% to 80% is cheap. The step from 90% to 95% nearly doubles the wait. **Spare capacity is what you pay for predictable response times.** This is why lesson 1.1 planned for servers that are 60% busy.

The curve assumes random arrivals and a wide spread of work sizes. Your system will have its own numbers, so measure it. The shape stays the same.

## Averages hide the people who wait

The **95th percentile**, written p95, is the time that 95% of requests stay under. One in twenty is slower.

Always ask for percentiles instead of the average, for two reasons:

- **The average describes nobody.** Ninety-nine answers in 10 ms and one in 10 seconds average about 110 ms. No visitor saw 110 ms.
- **Visitors make many requests.** If a page needs 20 calls and each is slow 5% of the time, 64% of page views contain at least one slow call.

The second point is called **fan-out**, and it grows with every service you add. It is one of the hidden costs of splitting a system into many small ones.

## Past the edge

Now set arrivals above capacity. There is no answer to "how long does it take" any more. The queue grows for as long as the load lasts.

Then it gets worse. After a second, visitors give up and press reload. Your server does not know. It keeps working through requests whose owners have left, so it is completely busy and almost nobody is served.

Engineers separate two numbers here. Throughput counts all the work done. **Goodput** counts only the answers that arrived in time to be useful. In an overload, throughput can stay high while goodput collapses.

Reloads and automatic retries add traffic at the worst moment. That is how a busy minute becomes an outage that outlives its cause.

## Three ways out

1. **Add capacity.** Use a bigger machine (**scale up**) or more copies (**scale out**). Scaling out needs an application that keeps no state in its own memory, and a load balancer in front.
2. **Do less work per request.** Use an index, a cache or fewer queries. Halving the work doubles the capacity, and it costs nothing per month.
3. **Refuse early.** Limit the queue and answer "busy, try again" at once. This is called **load shedding**. It sounds rude. In fact it protects everyone who was already let in.

You need the third one even when you have the first two. Cloud providers can add copies automatically, which is called **autoscaling**, but it has to notice the load, start the copies and wait until they are ready. Count on minutes unless you have measured less. Encore's rush lasts five.

So for a known sale you start the copies beforehand, and you limit the queue for the day your estimate is wrong.

One warning about scaling out. More copies of the application help only if the application was the limit. If every copy waits for the same database, you have moved a longer queue closer to it. **Find the bottleneck before you add anything.**

## Break it yourself

The lab starts a small web service on your computer and sends it real HTTP requests. One instance has 4 workers and 20 ms of work per request, so it can finish about 200 per second. Callers give up after one second. Each run takes about ten seconds.

Predict the result before each command:

```sh
node labs/1.2/run.mjs 100
node labs/1.2/run.mjs 180
node labs/1.2/run.mjs 300
node labs/1.2/run.mjs 300 2
```

The third is the one to remember. The service can finish 200 requests per second, and on our test run only about 80 per second were served in time.

Look closely at the percentiles in that run. They cover only the callers who got an answer, so they look better than the truth. **A dashboard that ignores failed requests will flatter you during an outage.**

Now fix it. Open `labs/1.2/exercise.mjs`, find the `TODO` and limit the queue. It takes three lines.

```sh
node labs/1.2/check.mjs
node labs/1.2/run.mjs 300 1 exercise
```

The same single instance should now serve about 200 per second, and refuse the rest at once.

## Write the decision down

Architects are judged on decisions that others can understand later. Record this one in half a page, called an **architecture decision record**, or ADR. Here is one for Encore:

```text
Title:         Limit the request queue and add copies before big sales
Context:       2,400 requests/s for 5 minutes, on dates we know in advance
Options:       Autoscaling only / extra copies all year /
               scheduled copies with a queue limit
Decision:      Start copies 30 minutes before a sale, sized for 60% busy.
               Each copy refuses new work when its queue is full.
Why:           Autoscaling may react too late for a 5-minute rush.
               Extra copies all year cost money on about 340 quiet days.
Consequences:  Someone must enter sale dates. Some visitors see "busy".
Revisit when:  More than 1% of requests are refused during a sale
```

Notice that the decision names what gets worse. A record with no disadvantages is an advertisement.
