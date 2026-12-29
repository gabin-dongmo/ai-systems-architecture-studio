# Linear Algebra Studio

A self-study course that starts from zero and aims at the linear algebra a mathematics student knows at the end of a bachelor's degree, including the proofs. Open [index.html](index.html) in a browser. Keep the folders together. It works offline.

**Ready now:** all of Part 1. That covers vectors, linear combinations and span, dot products, and lines and planes. The full path has 54 lessons in ten parts. Open **Course map** in the player, or read [content/views.json](content/views.json), to see all of them with a checkpoint for each part.

| Part | Subject |
| --- | --- |
| 1 | Vectors in the plane and beyond |
| 2 | Systems of linear equations |
| 3 | Matrices as actions |
| 4 | Reading and writing proofs |
| 5 | Vector spaces |
| 6 | Linear maps |
| 7 | Determinants |
| 8 | Eigenvalues and eigenvectors |
| 9 | Inner product spaces |
| 10 | Canonical forms |

## Study a lesson

Read a passage, predict what its experiment will do, then drag the arrows. Finishing the last passage opens **Practice**, where numeric answers are checked and every problem has a worked solution. **Listen** reads the lesson aloud when your browser has a voice installed on your device.

Your notes and progress stay in the browser. Use **My progress → Back up progress** before you move the folder or change browsers.

## Add the next lesson

Read [AGENTS.md](AGENTS.md), including the section on math, experiments and problems. Follow the order in the course map. After adding a lesson, add its ID to `refs` for its part in `content/views.json`, then run `python3 studio.py build` and `python3 studio.py check`.

[Credits and reuse](NOTICE.md)
