# Workflow or agent?

## The first architecture decision

You can now build an agent. The next skill is knowing when not to.

The question is **who chooses the next step?** Anthropic's engineering guide draws the line this way: in a **workflow**, models and tools follow paths written in code. In an **agent**, the model directs its own process and its own use of tools.

Both can use the same model and the same tools. They differ in who holds the control flow, and that changes cost, testing and risk.

## Four designs, from least to most freedom

Think of a request that reaches a support team.

1. **Plain code.** A rule reads the order status and returns it. No model at all.
2. **One model call.** Code gathers the facts, and a model writes the explanation.
3. **A workflow.** Several steps in a fixed order or with fixed branches. For example, one call classifies the request, code picks the handler, and a second call drafts the reply.
4. **An agent.** The model looks at the request, picks a tool, reads the result and picks again until it is done.

**Start at the top and move down only when the simpler design fails on real cases.** Each step down gives you flexibility. In exchange you give up some predictability, and the system gets harder to test.

## What freedom costs

Suppose each step of a run goes right 95 times out of 100. That sounds good. Now chain ten steps, each depending on the last.

Move the sliders and look for two effects. First, small errors multiply. Second, input grows faster than the number of steps, because each call sends the whole history again.

This is a simple model. It assumes that steps fail independently and that nothing recovers. Real agents do sometimes notice a mistake and fix it, especially when a tool returns a clear error. Use the numbers to compare designs, not to predict production.

It also shows you where to work: **fewer steps, more reliable steps, and checks that catch a mistake before the next step builds on it.**

## When freedom pays

An agent earns its cost when all four of these are true:

- **The path varies.** You cannot list the steps in advance, because each result changes what to look at next.
- **The value is high enough** to pay for several model calls and a slower answer.
- **The model is capable of it.** You have seen it do this kind of task on real examples.
- **Mistakes are visible and recoverable.** A test, a reviewer or an undo catches them.

Investigating an incident often fits. Calculating an invoice does not: the path is known, and a mistake is expensive.

If you can draw the flowchart, build the flowchart.

## One job, built twice

The lab builds the incident investigator both ways. The workflow always reads errors and releases, then asks for one explanation. The agent chooses what to read.

```sh
node labs/1.2/compare.mjs
```

The first incident was caused by a release, and both designs find it. The agent sends many times more tokens to get there.

The second was caused by a card provider's outage. The workflow never looks at the provider status, so it misses. The agent follows the evidence and finds it.

Do not conclude that agents are better. If provider outages are common, you can add one line to the workflow and it will find this one too. **An agent is worth its price for the cases you could not list in advance.** Many teams use both: a workflow for the known cases, and an agent for the rest.

The models in this lab are scripts, so this result shows how the designs differ. It is not a measurement of a real model.

## Freedom to choose is not freedom to act

There are two separate dials:

- **Control flow:** who picks the next step?
- **Authority:** what may the system do without asking?

An agent can choose its own path and still only be able to read. Set authority one level at a time:

1. **Read.** It gathers evidence and explains.
2. **Propose.** It drafts an action, and a person approves the exact action.
3. **Act within limits.** It performs actions that are reversible, capped and logged.

Start at *read*. Move up only when you have evidence from the level below. The approval gate you wrote in lesson 1.1 is what makes level 2 real.

## Write the decision down

Architects are judged on decisions that others can understand later. Record this one in half a page, called an **architecture decision record**, or ADR:

```text
Title:         Investigate checkout incidents with a read-only agent
Context:       What problem, for whom, how often, and what happens today
Options:       Plain code / one model call / workflow / agent
Decision:      Which one, and its authority level (read, propose, act)
Why:           The cases that ruled out the simpler options
Consequences:  Cost per run, response time, and what gets harder
Revisit when:  A measurable trigger, such as "80% of runs follow one path"
```

The last line matters most. When most runs start to follow the same path, that path has become known, and you can turn it into a workflow.

Write one now for a system you have worked on. It is the best exercise in this lesson.
