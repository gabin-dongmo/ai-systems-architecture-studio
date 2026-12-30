# Build your first agent loop

## The part you already know

You have called hundreds of services from .NET, Node.js and Java. An agent uses the same skills: requests, responses, validation, timeouts and state.

One thing is new. In your usual code, **you** decide which call comes next. In an agent, a language model proposes the next call after reading what happened so far. Your code still decides whether that call runs.

By the end of this lesson you will have run a complete agent, broken it on purpose and added an approval gate to it. The code is JavaScript. The design is the same in C# and Java.

## A model call is a stateless function

Forget the chat window. To your code, a language model is a remote function:

```js
const reply = await model({ messages, tools });
```

`messages` is the whole conversation so far. `tools` describes the functions you are willing to offer. The reply is either text or a request to use a tool.

The function remembers nothing. If the third call needs to know what happened in the first, you must send it again. Some providers offer to store the conversation for you, but the model still reads all of it on every call.

Two consequences matter for design:

- **Your application owns the state.** The transcript is data you store, trim and protect.
- **Longer runs cost more per call.** Every step makes the next request larger. Caching lowers the price of the repeated part, but the model still has to read it.

## A tool call is a request

You describe a tool with a name, a sentence about its purpose and a JSON Schema for its input:

```js
{
  name: 'get_recent_errors',
  description: 'List errors from the last hour for one service, grouped by message.',
  input_schema: { type: 'object', properties: { service: { type: 'string' } }, required: ['service'] }
}
```

When the model wants it, the reply contains something like this:

```js
{ type: 'tool_use', id: 'call_1', name: 'get_recent_errors', input: { service: 'checkout' } }
```

**Nothing has happened yet.** This is a message that proposes a function call. The model cannot reach your log service. Your code checks the name and the input, runs the function and sends back the result with the same `id`.

Treat that input as you would treat a request body from the internet. It can be well formed and still ask for something it should not.

## The loop

An agent is those two ideas inside a loop. This is the core of `labs/1.1/agent.mjs`, slightly shortened:

```js
const messages = [{ role: 'user', content: task }];

for (let step = 1; step <= maxSteps; step++) {
  const reply = await model({ messages, tools: definitions });
  messages.push({ role: 'assistant', content: reply.content });

  if (reply.stop_reason === 'end_turn') return answer(reply);
  if (reply.stop_reason !== 'tool_use') return stopped(reply);

  const results = [];
  for (const call of toolCalls(reply)) {
    results.push(await runTool(tools, call));
  }
  messages.push({ role: 'user', content: results });
}
return stopped('step limit');
```

Read it once more and find the model. It appears on **one line**. Everything else is ordinary software, and that surrounding software is called the **harness**. Most of an agent architect's work happens there.

The field names here follow Anthropic's API. Other providers use other names for the same exchange.

## Watch a run

Step through three runs of the same agent. Before some steps you will be asked what happens next. Decide first, then check.

Notice who acts at each step, and watch the number of tokens sent. A **token** is a small piece of text, often part of a word. Models read and charge by the token.

## Four ways a run ends

A loop that calls a paid service needs clear exits:

1. **Answered.** The model returns text and asks for no tool.
2. **Cut off.** The reply hit a length limit or was refused. A tool call in such a reply may be incomplete, so never run it.
3. **Out of budget.** Your code stops at a limit on steps, time or money. The model does not get a vote.
4. **Handed over.** The agent needs a person, either for approval or because the evidence ran out.

Notice what is missing from the list: *correct*. "Answered" means the model stopped. It says nothing about whether the answer is true. Checking that is a separate job, and Part 4 of this course is about it.

## Where the architecture lives

For each responsibility, ask who controls it:

- **Which step to propose next:** the model.
- **Which tools exist and what each can reach:** your code.
- **Whether this call is allowed for this user:** your code.
- **What the model gets to read:** your code.
- **When to stop:** your code, always. The model may also finish earlier.
- **Whether the result is good enough:** your tests and your reviewers.

A useful rule: **put a rule in code when breaking it would be unacceptable, and in the prompt when it is a preference.** "Answer in two sentences" can live in a prompt. "Never roll back production without approval" cannot, because a prompt influences the model without binding it.

## Run it yourself

Open a terminal in this course's folder. You need Node.js 20 or newer. These commands use a scripted stand-in for the model, so they are free and work offline.

```sh
node labs/1.1/run.mjs
node labs/1.1/run.mjs broken
node labs/1.1/run.mjs stubborn
```

Then do the exercise. Open `labs/1.1/exercise.mjs`, find the `TODO` and add an approval gate. It takes a few lines. Check your work with:

```sh
node labs/1.1/check.mjs
```

Six checks fail before you start. All eight should pass when you finish. A solution is in `labs/1.1/solution.mjs`.

When you want to see a real model make the decisions, read the first lines of `labs/1.1/live.mjs`. It uses the same loop, needs an API key and costs a little per run.
