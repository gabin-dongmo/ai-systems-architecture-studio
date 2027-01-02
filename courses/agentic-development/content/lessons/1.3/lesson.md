# Budgets, stopping and handing over

## Done is only one way to stop

In lesson 1.1 a step limit ended the stubborn run. That was enough to keep the loop finite. It is not enough for production.

Picture the incident investigator at 3 a.m. It reads eight logs, reaches its limit and returns `stopped: step limit`. The person on call now has to start from zero, and nobody knows what those eight reads showed.

A good stop does three things:

1. It happens **before** the next expensive step, not after it.
2. It says **why** it stopped.
3. It leaves the next person **further ahead** than when the run began.

This lesson builds all three.

## Three budgets, three different failures

One limit is not enough, because runs go wrong in different ways:

- **Calls** catch a run that wanders. Each step is small and cheap, and it never gets to an answer.
- **Tokens** catch a run that swells. One tool returns a huge log, and every later call sends that log again.
- **Time** catches a run that waits. A slow service uses almost no tokens, and the user has already left.

The check belongs in front of the model call:

```js
while (true) {
  const reason = budget.blocked();
  if (reason) return stop(reason);

  const reply = await model({ messages, tools });
  budget.record(reply.usage);
```

Tokens have a catch. You learn what a call cost only after you have paid for it. But history only grows, so **the next call will send at least as much as the last one did**. If that would not fit, stop now.

The result is still an estimate. One large tool result can push the next call over the limit, so cap the size of tool results as well.

## A deadline must reach the tools

Suppose the run may take 60 seconds, and a log search hangs for ten minutes. Checking the clock between model calls does not help, because the loop never gets back to the check.

So pass the remaining time down to every model call and every tool. In .NET you would use a `CancellationToken`. In JavaScript it is an `AbortSignal`:

```js
await beforeDeadline(signal => tool.run(input, { signal }), budget);
```

**Cancelling is a request, not an undo.** When you stop waiting, the other service may already have done the work, or may still do it. For a read, that does not matter. For a refund or a rollback, the honest status is *outcome unknown*, and trying again could do it twice. Lesson 2.2 solves that problem.

## Going in circles

A run that repeats itself wastes its budget without learning anything. You can often see it before any limit is reached: **the same tool with the same input, again.**

The lab allows a call twice and stops the run at the third. Twice is reasonable, since a first attempt may fail for a moment.

This rule has edges. A tool that checks whether a deployment has finished is *supposed* to return something new for the same input. For a tool like that, let your code do the waiting, and give the model one call that returns when the deployment is done.

A repeat check also misses the run that wanders from service to service and never repeats exactly. That is why you need the budgets too.

## Ask a person, then wait properly

Sometimes the missing fact is in no system. "Do you mean the web checkout or the mobile one?" has a quick answer, if someone asks.

To the model, a person can be one more tool:

```js
{ name: 'ask_person',
  description: 'Ask the person who requested this work one question. Use it only for facts that no other tool can give you.' }
```

To your architecture, a person is very different from a tool. People answer after lunch, or on Monday. Do not keep a process waiting for them. **Save the run and end the process.**

You can do that because of something from lesson 1.1: the model remembers nothing, so the transcript *is* the run. Store it with the id of the open question. When the answer arrives, add it as that tool's result and start the loop again, on any machine.

Before you resume, check what may have changed. Is this person still allowed to approve? Is the evidence from Friday still true?

## Watch three endings

Step through three runs. In each one, decide what should happen before you look.

Pay attention to the last event of each run. Ask yourself whether you could continue the work from what it gives you.

## What a handover contains

When a run stops early, write a **handover** for the person who continues:

- **The task,** in the words of the person who asked.
- **The reason** it stopped.
- **What was checked,** and what each check returned.
- **What failed or never ran.** "I could not read the provider status" is very different from "the providers are fine".
- **What it cost,** so that someone can judge whether a larger budget makes sense.

**Build this in code, from the transcript.** You could ask the model for a summary, and its reading of the evidence is often useful. But the model may be the part that failed, and the budget may be spent. Facts come from code. Interpretation from the model is an addition, labeled as such.

A handover copies tool results to a new reader. Check that this reader may see them, and remove secrets first.

## Choosing the numbers

Do not guess the limits. Measure them:

1. Run the agent on real cases with generous limits.
2. Look only at the runs that **succeeded**. How many calls did the longest normal ones need?
3. Set the limit a little above that. A run that goes far beyond every successful one rarely recovers.
4. Count how often each limit stops a run, and read those transcripts.

If a limit never fires, it may be too loose to protect you. If it fires every day, either the limit is too tight or the agent has a problem. Raising the limit without reading the transcripts hides which one.

Then multiply. **Limit per run × runs per day × price** is the most you can spend in a day. That is a number your manager will ask for, and now you have it.

## Run it yourself

```sh
node labs/1.3/run.mjs stubborn
node labs/1.3/run.mjs wandering
node labs/1.3/run.mjs slow
node labs/1.3/run.mjs ask
```

Read the handover that each of the first three prints. Could you continue from it?

Then open `labs/1.3/exercise.mjs`. It has two gaps: the function that decides when to stop, and the one that builds the list of checks. The loop is already written for you in `labs/1.3/agent.mjs`.

```sh
node labs/1.3/check.mjs
```

Eight of the eleven checks fail before you start. The demo runs use `solution.mjs`, so they work before you finish. Try not to look at it yet.

That completes Part 1. You have a loop, a reason to use it and a way to stop it. Part 2 gives it better tools.
