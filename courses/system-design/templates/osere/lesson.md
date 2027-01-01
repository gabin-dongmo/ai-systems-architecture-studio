# How to recover a lost draft

## Outcome

A writer can resume editing after an unexpected shutdown. Ask them how much work they'd be willing to lose.

## Scope

Use one device, one writer, and one draft. Keep synchronization across devices for a separate exercise.

## Execution

Trace three things through a save. Which action starts it? Which component owns the draft? What connects a successful write to the status the writer sees?

The editor sends a snapshot to local storage. Storage confirms the write. The editor then marks that revision as saved.

## Recovery

Close the editor before storage confirms a write. Which revision should appear when you reopen the draft? What should the writer see if the disk's full?

## Evidence

Give each revision a number. Compare the last confirmed number with what you get after a restart. Repeat the test with a failed write.
