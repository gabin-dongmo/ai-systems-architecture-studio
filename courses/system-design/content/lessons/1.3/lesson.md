# Failure, spare capacity and availability targets

## Everything fails, so choose how

Disks wear out, networks drop packets, certificates expire and somebody deploys a bug on a Friday. With one server, a failure is an event. With a hundred, it is an ordinary Tuesday.

You cannot design a system that never fails. You can decide three things in advance: **how often people notice, how long it lasts and how much stops working.**

In lesson 1.1, Encore's owner said that the site must never go down. This lesson turns that sentence into a number, a design and a price.

## What "available" means

**Availability** is the share of the time that a system does its job. A process that is running but answers every request with an error is not available.

A percentage is hard to feel, so translate it into time. In a month of 30 days, you may be down for about:

- **99%:** 7.2 hours
- **99.9%:** 43 minutes
- **99.95%:** 22 minutes
- **99.99%:** 4.3 minutes

People call these "two nines", "three nines" and so on. Look at the last one. Four minutes is less time than it takes a person to wake up, open a laptop and find the problem. **From 99.99% on, recovery has to be automatic.**

Two questions make a target useful:

1. **For which action?** Encore can promise more for browsing than for paying.
2. **Counted how?** Forty-three minutes on a Monday night cost little. The same minutes during a big sale could end the company. Counting *failed requests* instead of minutes gives the busy moments more weight, and we will prefer it from here on.

## A chain multiplies

To sell a ticket, Encore needs its load balancer, its application, its database and the payment provider. All of them must work at the same moment. When an action needs every part in turn, their availabilities multiply:

```text
99.99% × 99.5% × 99.5% × 99.9% = 98.9%
```

That is about 8 hours of downtime per month, and no single part looks bad.

The experiment starts with those numbers. They are assumptions for practice. Try these steps in order:

1. Give the application a second copy, then the database. See how far the total rises.
2. Look at what is left. Most of it now comes from the payment provider, and you cannot run a second copy of somebody else's company.
3. Clear the payment provider's box. That is the availability of **browsing**, which does not need it.

Each step taught something different: copies help, outside services set a ceiling, and the strongest move is often to **need less**.

## Why copies help, and when they don't

If one server is down 0.5% of the time, two are down together 0.5% × 0.5% of the time. That is about one second per month. It looks like magic, and it rests on one assumption: **they fail independently.**

Real copies share things:

- the same power supply, network or building
- the same software, with the same bug
- the same deployment, which breaks both within a minute
- the same expired certificate or wrong setting
- the same database

This is why cloud providers offer **availability zones**: separate groups of data centers inside one region, close enough to work together and built to fail apart. Spreading copies over zones removes the first item on the list. It does nothing for the other four. Those need careful releases, which is Part 7.

So treat the formula as the best case. When somebody shows you eight nines, ask what the copies have in common.

## A spare must be able to carry the load

Here is a mistake that looks like good engineering. In lesson 1.1, two servers were enough for Encore's ordinary peak of 208 requests per second. Each can handle 200, so each is about half busy. Two copies, so we are safe?

One fails. The other now receives 208 requests per second and can finish 200. You know from lesson 1.2 what happens next: the queue grows without end, and the second server becomes useless too. **You paid for redundancy and bought a slower outage.**

With three servers, losing one leaves two that are about half busy. Nobody notices.

The rule is to count what remains, not what you own: **after losing one zone, the rest must still carry the peak.** For the big sale, that was 30 copies in 3 zones instead of 20.

Notice also what this design does *not* do at the moment of failure. It starts nothing and asks nobody. The spare copies are already running. Engineers at AWS call this **static stability**. A plan that says "we will start new servers when a zone fails" depends on starting servers at the exact moment when everyone else in that region is trying to do the same.

## Repair quickly

There are two ways to be more available: fail less often, or recover faster. The second is usually cheaper.

Suppose something breaks once a month. If repair takes 2 hours, you reach 99.72%. If it takes 5 minutes, you reach 99.99%. The number of failures is the same.

Recovery has three parts, and each needs a design:

1. **Detect.** A load balancer asks every server for a **health check** every few seconds. Two or three failures in a row mark it as unhealthy. If it asks every 10 seconds and waits for two failures, a dead server still receives traffic for up to about 20 seconds.
2. **Switch.** Traffic goes to the remaining servers. For a database this is a **failover**: a standby copy takes over. For Amazon RDS with a standby in another zone, AWS says it typically takes 60 to 120 seconds.
3. **Repair.** The broken server is replaced, without hurry.

Your code is part of the switch. After a failover, existing database connections are dead, so the application has to open new ones. One detail for Java: the JVM can remember a DNS answer for too long and keep calling the old machine. AWS recommends a limit of 60 seconds or less, in `networkaddress.cache.ttl`.

## A health check can cause the outage

What should `/health` test? It is tempting to check everything, including the database.

Think it through. The database has a short problem. Every server reports that it is unhealthy, all at once. The load balancer removes all of them, and now even the pages that never needed the database are gone. **A small failure became a total one.**

Two habits prevent this:

- For the load balancer's check, test **only this server**: is the process alive, and can it answer?
- If *every* server looks unhealthy, distrust the check and keep sending traffic to all of them. This is called **failing open**. AWS load balancers do it.

Watch the database in a separate alarm that calls a person.

## Fail in part, not in full

When the payment provider is down, what should a visitor see?

An error page for the whole shop is the easy answer. A better one: browsing works, seats can be reserved for a few minutes, and the payment button says "Payment is unavailable. We will keep your seats until 20:15."

This is **graceful degradation**. It turns a **hard dependency**, without which an action fails, into a **soft** one. Go through your design and ask of each part: *when this is gone, what can we still do?* The answers often improve availability more than another copy would, and they cost only thought.

## Break it yourself

The lab runs three small servers behind a load balancer. After two seconds, server B crashes. Three seconds later it comes back.

```sh
node labs/1.3/run.mjs
```

One request in three fails for as long as B is down, although two healthy servers are waiting. Spare capacity without detection is only half a design.

Open `labs/1.3/exercise.mjs` and complete the three `TODO`s. Then compare:

```sh
node labs/1.3/check.mjs
node labs/1.3/run.mjs exercise
```

On our test run, failures fell from 60 to 5. Where do the last few come from? Then try a different failure, in which the health checks fail on every server although all of them still work:

```sh
node labs/1.3/run.mjs exercise shared
```

Nothing should fail. Remove your third `TODO` and run it again to see what failing open saved you from.

## Set the target

More nines cost more: extra copies, automatic recovery, practice and slower change. So a target is a business decision, and your job is to offer it with a price.

Here is one for Encore:

```text
Title:         Availability targets for Encore
Context:       A sale brings in most of a month's revenue in an hour
Decision:      Browsing: 99.95% of requests succeed in any 30 days
               Buying:   99.9%, and 99.95% during an announced sale
               Three zones. Losing one must go unnoticed
Why:           One more nine needs a second region and a second
               payment provider. The owners value a lost hour at less
Consequences:  50% spare servers during sales. No releases on sale days.
               Buying needs a soft failure for the payment provider
Revisit when:  A lost sale hour costs more than a year of a second region
```

A word about provider promises. AWS commits to 99.99% per month for EC2 servers spread over at least two zones, and to 99.5% for a single one. If it misses, you receive a credit on that bill. Your lost ticket sales are not included. **A service level agreement tells you what you get back, not what will happen.**
