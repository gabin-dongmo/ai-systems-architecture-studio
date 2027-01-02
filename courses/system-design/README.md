# System Design Studio

A hands-on course that takes a developer from first estimates to designing cloud systems as an architect. Open [index.html](index.html) in a browser. Keep the folders together. The lessons work offline.

**Ready now:** all of Part 1, and lesson 2.1. The full path has 40 lessons in nine parts. Open **Course map** in the player, or read [content/views.json](content/views.json), to see all of them with a checkpoint for each part.

| Part | Subject |
| --- | --- |
| 1 | Numbers before boxes |
| 2 | Cloud foundations |
| 3 | Data |
| 4 | Speed and scale |
| 5 | Messages and distributed work |
| 6 | Services and interfaces |
| 7 | Reliability and operations |
| 8 | Security and cost |
| 9 | The architect's work |

## Run the code labs

You need Node.js 20 or newer. The labs for Part 1 are free and need no cloud account. From lesson 2.1 on, `cloud.mjs` labs use your own AWS account. They print every command, and each has a `clean` step.

```sh
node labs/1.1/check.mjs
node labs/1.2/run.mjs 300
node labs/1.2/check.mjs
node labs/1.3/run.mjs
node labs/1.4/check.mjs
```

## Add the next lesson

Read [AGENTS.md](AGENTS.md), including the section on code, experiments and problems.

[Credits and reuse](NOTICE.md)
