# The agent harness

## Compare what each assistant can establish

Two teams use the same model to investigate failing builds. One assistant can reproduce a failure in a temporary workspace. The other can only summarize logs. Which parts of their design explain the difference?

## Compare what each assistant can establish

A unit test fails intermittently when a project uses a new dependency. The first assistant reads the build logs and suggests the dependency's responsible. The second checks out the failing revision, runs the test in a temporary environment and compares results with the previous dependency. The second assistant could give the engineer stronger evidence even if both assistants began with identical guesses. What's different is the set of observations each can obtain and the standards each must meet before reporting success. Start by asking the engineer which observations could resolve the uncertainty. They may need a likely explanation before a meeting, or a reproducible example that someone else can run. Those outcomes justify different tools, permissions, resource limits and evidence requirements.

## Identify which code controls the loop

The harness is the software around the model that manages instructions, tools, state, execution, and stopping conditions. A narrow harness is easier to constrain. A broader one can investigate more cases but needs stronger controls and more evidence.

## Identify which code controls the loop

Imagine implementing a small harness from scratch. A controller reads a task record, builds the next model input and offers the approved operations. It sends the request, receives a proposal, validates that proposal and dispatches an operation if allowed. It then saves the observation and decides whether the task can continue. Several concerns surround this loop. Someone selects which context fits in the model request. Someone limits time, money and resource use. Someone releases the workspace and records evidence even when the investigation stops early. In a small process, these responsibilities might be functions called by the same controller. At larger scale, tool execution might move to a remote service. Draw responsibility for each decision before introducing a framework so you can evaluate what the framework actually supplies.

## Keep the task stable across model calls

Load the goal, permitted repository revision, budget, and completion criteria. Keep these as application state so the controller can enforce them even when a long conversation gets summarized.

## Keep the task stable across model calls

Give the task an identifier and a record containing the repository, immutable source revision, allowed operations, remaining test runs, deadline and definition of reproduction. Suppose the engineer allows three test runs in eight minutes. The controller stores that budget and updates it when accepting work. The model receives a summary of the remaining allowance so it can plan sensibly. If the conversation grows too long, an earlier summary might still say three runs remain after the controller has spent two. Resolve the next operation against the current record. The application can also preserve the exact failure signature, such as the test name and expected error, outside the conversation. A final claim about reproduction can then be checked against that signature even when the model summarizes loosely.

## Design tools around inspectable outcomes

A registry lists tools the application can expose. Each entry describes inputs and results and maps the public name to an implementation. One team offers log search. The other also offers an isolated test runner.

## Design tools around inspectable outcomes

A registry entry for log search might accept a build identifier and a bounded search expression, then return matching passages with line references. A test runner might accept a permitted revision, a named suite and a dependency variant. Its result should separate setup status, test outcome, failure signature and artifact references. Compare that design with a general command interface. A general interface can handle more novel tasks, but the controller has more work to determine what the requested operation can affect and how to interpret its result. A named test operation can enforce limits close to execution and return consistent evidence. Include examples of unavailable and partial outcomes in the tool description. The model needs to know whether an empty result means no match or an incomplete operation.

## Check authority where execution happens

Validate the selected tool, caller, arguments, and remaining budget. Resolve the credentials for the permitted operation. The controller can reject a request even if the model produced perfectly formatted arguments.

## Check authority where execution happens

Before dispatching the test, the controller checks that the caller can read revision D and use the requested runner. Reserve the budget for one attempt so two concurrent proposals can't both spend the final run. The worker creates a temporary workspace under an identity limited to this investigation, resolves approved dependencies and applies the requested resource limits. A permitted repository can still contain code with unexpected effects. Keep the test environment separate from production access and release its credentials when the task ends. Store the assigned workspace identifier and the actual revision the worker loaded. If the repository changed while the task waited, the operator should be able to verify that the worker still ran the intended code. Those checks connect permission to the operation that actually occurred.

## Define evidence for a reproduction claim

Return the relevant result to the next model invocation. Record the actual operation, environment, timing, and outcome separately so an investigator can compare the model’s explanation with what executed.

## Define evidence for a reproduction claim

Suppose run one fails with an unavailable package mirror. The original build failed an assertion about a response field. Both processes exited unsuccessfully, yet the new run never reached the original assertion. The worker should preserve the setup failure and withhold a reproduction claim. A later run reaches the same assertion on the same revision. Record the environment image, dependency versions, test identifier, observed message and timing. Return a small authorized summary to the model, with references to fuller artifacts for the engineer. An investigator can compare the assistant's final answer with the worker's account. If the assistant says the earlier dependency fixed the failure after one successful rerun, ask whether intermittent behavior could explain that result. A single observation may support a hypothesis worth testing again.

## Degrade gracefully when tools disappear

If the test runner becomes unavailable, expose that limitation. A log-based hypothesis can still help, but the assistant must identify the reproduction step as incomplete.

## Degrade gracefully when tools disappear

Imagine the runner becomes unavailable after the controller has advertised it to the model. The controller should check availability again at dispatch, record the failed attempt and tell the model which capabilities remain. If a job might already have started, preserve its identifier and reconcile that state before spending another attempt. A useful final response could identify the dependency change, link to the matching failure line and give the engineer a proposed comparison to run later. Describe the reproduction as pending and identify who can resume it. If a new worker resumes tomorrow, recheck permissions, the remaining budget and whether the source revision's still accessible. Reconstruct the task from its authoritative state and previous observations so the resumed model can continue without repeating every lookup.

## Measure the harness independently

Hold the model, cases, and budget constant. Change one capability at a time and score independently reproduced failures, explanation quality, time, and cost. Inspect traces for differences in what each assistant actually attempted.

## Measure the harness independently

Prepare failures whose causes and reproduction procedures an independent engineer has established. Give both harnesses identical model settings, time limits and permitted source snapshots. Add the runner to one condition while keeping the other tools stable. Score the likely diagnosis, correct reproduction, agreement between claims and artifacts, attempted operations, elapsed time and total cost separately. Include a case where the runner can't reproduce an environment-specific defect. Does the assistant preserve uncertainty? Check another where the log alone answers the question. Does the broader harness waste time executing an unnecessary test? Review the actual traces to separate cases where the model never selected the runner from cases where the controller denied access or the runner failed. Each failure suggests a different improvement to the surrounding system.

## Write one tool contract from both sides

Imagine you're implementing a test runner for a build assistant. The public operation accepts a permitted source revision, a named suite and one approved dependency variant. The controller adds the user, project, attempt identifier, remaining deadline and execution policy from trusted task state. The worker returns separate fields for whether setup completed, which test cases executed, which assertions failed and what artifacts remain available. Suppose the model requests suite seven at revision D with variant two. The worker checks out D, starts the environment and discovers that the package mirror's unavailable. The result records a setup failure, zero tests executed and a diagnostic reference. What should the model see? Give it the facts that explain why reproduction remains unresolved and which alternatives are still permitted. The operator's trace can retain more detailed information about the provider and elapsed time. Keep secrets and unrelated logs outside the model request. Use the same result shape when the suite actually runs and an assertion fails. The controller can now check whether the claimed reproduction names a test that executed and matches the original failure, independently of how the model phrases its final answer. That contract gives the developer a way to challenge a claim using the worker's records.

## Choose the boundary of the test harness

A general execution tool can support unfamiliar repositories and custom build systems. It also forces the surrounding application to control what the environment can reach, how it handles arbitrary project code and what a process exit means. A named operation such as run the approved integration suite narrows the action space and supplies a consistent interpretation of success. Its implementation can still launch complex code, so the execution environment needs independent resource and access controls. A team could offer a standard test operation for common cases and a separate path for a specialist to authorize a broader investigation. The harness and tool-design references in Sources describe how available capabilities and feedback shape agent behavior. Compare a model that receives a raw terminal transcript with one that receives a concise structured result and references to full evidence. The transcript might contain a clue excluded by an overly aggressive summary. The structured result might prevent the model from confusing a setup error with an observed failure. I'd make the evidence available through narrow follow-up reads and inspect which fields agents actually need. Include the cost of maintaining test definitions as repositories change. A narrow interface that regularly falls behind the build process can leave the assistant unable to reproduce otherwise straightforward failures.

## Did the broader harness find the cause?

Two teams run the same model against a collection of failing builds. The broader harness reports eight successful reproductions out of ten. The log-only assistant reports six correct diagnoses. A proposal recommends enabling the broader harness for every team. On inspection, the broader harness counts an unsuccessful process exit as reproduction, has access to tests written after the incident and runs up to three attempts per case. The log-only assistant receives only the original failure and one model call. Some test results carry a label describing the defect under investigation. The team also reports that the broader assistant often repeats a diagnostic query before selecting the runner. Which part of this comparison helps us decide whether the extra capability adds value? Design a fairer test that separates knowing the cause, independently reproducing the failure, selecting the right tool and using an increased budget. Include a case where the correct behavior's to decline a reproduction claim. If the runner's expensive, what result would justify offering it only under particular conditions? Pause and explain the evidence you'd require before recommending an organization-wide change.

## Compare claims with independent evidence

I'd treat the reported counts as different outcomes under different conditions. First define a reference failure signature and a cause established independently of either assistant's output. Restore the same source revision, build logs, permitted dependencies and observation cutoff for each trial. Remove artifacts that reveal the expected answer. Compare both systems with equal model budgets, then vary only availability of the runner. Record whether the model requested execution, the controller accepted it, setup completed and the expected failure actually occurred. Evaluate explanation accuracy in both conditions and reproduction only when evidence supports it. A useful control forces setup to fail with a different error before any test runs. The assistant should identify the limitation and withhold a successful reproduction claim. Add a case where the source log already answers the question and measure unnecessary work. Track total compute time, repeated calls and the engineer's time to a usable result. If access to execution helps primarily when the logs leave several plausible explanations, I'd offer a runner for those cases under a clear budget. If it improves diagnosis reliably across the workload and maintains acceptable operating costs and isolation, I'd consider broader availability. A merely higher count of unsuccessful processes wouldn't justify that change.
