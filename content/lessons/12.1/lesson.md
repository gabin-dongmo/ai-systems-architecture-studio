# Workload characterization

## What does a request represent?

A platform team wants one capacity estimate for all its AI work. A developer waiting for an explanation, an agent running a migration and a nightly evaluation each experience delay differently. First we need to describe the work and who waits for it.

## What does a request represent?

Ask the team to count yesterday’s requests. The editor engineer might give you a number of questions. The inference engineer might count individual calls to a model. The migration engineer might count repositories. Imagine one repository takes sixty model calls to migrate. A dashboard showing sixty requests could describe an entire migration or sixty separate developers waiting for help. Those situations justify different scheduling decisions. Give a task a stable identifier and associate each call with its parent task. For an interactive task, record whether a person can keep working while the response arrives. For a migration, name the observable finish, perhaps the moment the converted repository builds and the owner receives the results. Now we can tell what gets delayed when we postpone a call.

## Measure demand before choosing queues

A shared queue can keep machines busy. Separate queues make it easier to protect interactive responses from long jobs. Before choosing, we'd characterize the arrival pattern, size and completion requirement of each workload.

## Measure demand before choosing queues

Think about the shape of demand. Six hundred requests in a minute average ten per second. Suppose a worker pool handles twelve comparable requests a second. Ten evenly spaced arrivals per second leave spare capacity in this simplified model. Six hundred arriving together take roughly fifty seconds to clear, even if nobody else arrives. We need arrival timestamps precise enough to see bursts. A histogram of prompt lengths helps too, but keep the association between size and arrival time. A deployment could trigger a synchronized burst of particularly large prompts. Shuffling those lengths independently would make our test easier than the incident. For privacy, we can often retain token counts, task types and relative timing while replacing the original text with synthetic inputs.

## Separate waiting from generation

The client records when a question leaves the editor, when the first useful response appears and when the answer finishes. Long prompts and long answers place different demands on the serving system.

## Separate waiting from generation

Assume the editor sends a request at time zero. The gateway accepts it at fifty milliseconds, the model worker starts at four hundred and the first generated token reaches the client at eight hundred. The editor buffers a complete line until nine hundred milliseconds. Which number would you quote? To the developer I’d describe the nine hundred milliseconds, provided that line actually helps. To the serving engineer I’d also report the three hundred and fifty milliseconds between acceptance and execution. It’s a candidate for investigation. The request could’ve been waiting for authentication, a free worker or more inputs to form a batch. Instrument those boundaries before assigning the whole interval to one cause. Keep the final completion time too. A fast introduction followed by a long pause still interrupts work.

## Reconstruct the agent’s demand

A background agent alternates between model calls, tools and waits for external events. Record the number of calls per task and the time between them. A task can stay open for hours while using little accelerator time.

## Reconstruct the agent’s demand

Give the migration agent sixty sequential calls at two seconds apiece. That’s two minutes inside model requests. If the overall job lasts an hour, where did the other fifty-eight minutes go? It might have been waiting on a build farm. It might have spent time reading files or waiting for approval. Even the two minutes include queues and communication, so charging two minutes of exclusive accelerator use would need stronger evidence. Draw one interval per attempt and mark which attempts overlap. For parallel agents, adding every duration can produce a number larger than wall time. We’d use that sum to investigate demand on the shared service. We’d use the longest dependent sequence of operations to investigate why this migration finished late.

## Work backward from a deadline

An embedding job converts documents into vectors for search. An evaluation job runs test cases and scores results. For both, record the number of items, their size distribution and the deadline for the complete set.

## Work backward from a deadline

A nightly evaluation needs scores for a hundred and eighty thousand cases in ninety minutes. Divide the work by fifty-four hundred seconds and you get about thirty-three and a third cases per second. Suppose the report needs the last fifteen minutes to aggregate results. Now the workers need forty cases a second before allowing for retries. If each case calls a model twice and runs a separate grader, describe those three operations independently. A grader using the same accelerator pool competes with the very requests it’s grading. For document indexing, include the time until the search service can retrieve new vectors. Completing the embedding calculation doesn’t guarantee a developer’s next search can find the document. Define one finish event for each promised outcome.

## Compare progress on equal footing

Training updates model parameters across repeated steps. The team needs examples processed per second, time to a quality target and time lost to checkpointing or recovery. A first response metric wouldn't describe that work.

## Compare progress on equal footing

Picture a training run taking one second per step and pausing twenty seconds to save every hundred steps. One complete cycle takes a hundred and twenty seconds. Saving accounts for one sixth of that time. Doubling the interval would reduce that fraction, but a crash could discard more work. A checkpoint needs the state required to continue, which can include the optimizer’s accumulated values and the position in the training data. Test restoring it. An accelerated run that processes more examples per second can still take longer to reach an agreed validation score if a larger batch changes how the model learns. Hold the evaluation set and quality criterion fixed when you compare time to target, and report runs that never reach it.

## Protect the deadline during a burst

If a repository migration triggers a sudden burst of indexing, defer lower-priority batches or reserve capacity for developers. Revisit the assumptions about simultaneous arrivals.

## Protect the deadline during a burst

Say we dedicate two of eight identical workers to editor requests. The remaining six might finish the nightly evaluation on time, or they might leave a backlog that grows every night. Try lending idle interactive capacity to small indexing batches. Cap each borrowed assignment so an editor request won’t wait behind an entire repository. That only works if the scheduler can reclaim capacity within the acceptable delay. A running batch that can’t be interrupted sets a lower bound on how quickly a borrowed worker can respond. Make every completed indexing unit identifiable so rescheduling doesn’t add duplicate documents. Monitor the age of the oldest waiting batch alongside the editor delay. Otherwise a policy that makes interactive work look healthy can postpone maintenance indefinitely.

## Replay an arrival trace

Replay typical and bursty arrivals with representative input sizes. Compare interactive response times, completed background tasks and missed batch deadlines for each queue design.

## Replay an arrival trace

Run the original timestamped arrivals into both designs. Have the load generator send the next request on schedule even when the last request hasn’t returned. A generator that waits for each response reduces its own demand when the service struggles. Record offered, accepted, rejected and completed work. Now decide what you’d recommend if reserving workers cuts the slowest editor waits but pushes the nightly report past its deadline. My next question would be whether the deadline allows indexing to start earlier. If the inputs arrive too late for that, I’d test smaller borrowed batches or additional capacity. We’ve turned a general question about how many machines to buy into a test of which commitments a specific schedule can satisfy.

## Design an event log for scheduling

The scheduler needs an input it can replay. I’d start with one row per event and a shared task identifier. Migration M nine has a call numbered twenty-seven. The first attempt times out. The second succeeds. Each row includes the workload class, call identifier, attempt number, event type and elapsed time from a common origin in the test. The arrival event also records input size, requested output limit and deadline. When the worker finishes, record the actual output size. Now reconstruct a call arriving at second ten, starting at second thirteen and failing at second eighteen. A retry arrives at second twenty and finishes at second twenty-four. The developer experienced fourteen seconds from the original arrival. The first attempt spent three seconds waiting and five seconds executing. The retry delay used two seconds. The last four seconds still need a start event if we want to separate waiting from execution. This is why I’d keep the individual events instead of a single duration field. We can derive a task view for the migration owner and a demand view for the serving team. In a replay, preserve the logical dependency. Don’t schedule the retry at second twenty if the first attempt under the revised design actually succeeded.

## Decide which arrivals to reproduce

A load generator can replay every recorded call at its original timestamp. This gives two configurations the same offered sequence, which helps isolate how their queues respond to demand. It also assumes the arrival process doesn’t change when the service gets faster. That’s reasonable for some external events, such as a scheduled import that starts every hour. It breaks down inside an agent loop. A migration agent may need the output of call twenty-six before it can issue call twenty-seven. If the new configuration finishes the first call late, a fixed replay could submit work that couldn’t exist yet. A different implementation simulates each task’s transitions, including the waits for external tools, and lets new model requests arrive when their prerequisites finish. MLPerf Inference describes benchmark scenarios with different demand patterns. When designing our own application test, we should also make the assumed client behavior explicit. I’d preserve the original arrivals of independent developer tasks, then simulate dependent work inside each migration. Compare this result with the fixed replay. If the fixed replay produces a much higher concurrency peak, inspect which overlapping calls depended on results that weren’t ready yet. The difference tells us whether the estimated need for extra workers rests on a realistic workload.

## A faster worker produces a larger backlog

Now change one condition. The team introduces a faster model worker that cuts the typical duration of an individual migration call in half. The number of repositories entering migration each hour stays the same. In a controlled trial the model queue drains earlier, but the external build service’s queue grows, and more developers wait for feedback on ordinary builds. The migration team shows a chart of model calls completed per minute. It has doubled during the opening burst. They propose adding another set of model workers to finish the remaining jobs even sooner. The build service is shared with developer changes and can start only a fixed number of builds each minute. Each successful planning call releases a build request. A migration can’t issue its next planning call until the build finishes. What measurement would help you distinguish a real increase in completed migrations from a temporary burst of intermediate work? Which event should control admission of additional migration tasks if the organization wants to protect ordinary builds? Prepare a short explanation for the platform team that accounts for both queues and identifies one result that could change your recommendation. Take a moment to reason through the first few tasks before hearing my answer.

## Regulate arrivals at the limiting service

I’d count repositories reaching their final verified build per hour and track the age of ordinary build requests alongside that outcome. A faster planning call can release work into the build queue sooner without changing the number of builds the service can complete. Use the task identifiers to join each call to its resulting build and measure how many migrations are waiting at that boundary. Test a limit on concurrent migration builds or a reservation for ordinary work. The migration coordinator can wait for available build capacity before releasing another eligible task. Keep the number and size of incoming repositories and developer builds comparable. As a negative control, replay the same developer demand with migration build submissions disabled while preserving the unrelated model traffic. If ordinary builds remain slow, investigate shared resources or other changes before assigning the cause to migration demand. If protecting build capacity restores developer waits and leaves completed migrations nearly unchanged, I’d keep the limit. If the build service consistently has idle capacity, migration tasks wait predominantly for inference and additional workers increase verified completions without delaying developers, I’d reverse that recommendation. The strongest evidence connects a proposed scheduling change to both customers’ outcomes through the operations they actually share.
