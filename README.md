# AI Systems Architecture Studio

Listen to a narrated lesson, pause to inspect a diagram, or change an input and see how the system responds.

## Start studying

**Extract the ZIP and open [index.html](index.html) in your browser.** If you cloned or forked the project, open the same file in your local copy. Keep the folders together. There’s nothing to install for playback.

The starter includes **The agent harness** and **Workload characterization**. The complete download covers **120 lessons across 17 subjects**. Select **Play all** to listen or **Experiment** to try a design decision. Lessons work offline. External readings need a connection.

Use **My progress → Back up progress** before moving folders, clearing browser data or switching browsers. Restore the file in the same edition.

![The agent harness lesson shows four connected components, synchronized captions and an interactive diagram.](preview.png)

## Make your own

Give a coding agent one of these prompts.

> Read AGENTS.md and run this studio locally.

> Use this as inspiration for a studio about urban ecology. Create it in a new folder with three short lessons, an observation exercise and a different visual design. Keep this copy intact.

Or use Python 3.9 or newer from the project folder.

```sh
python3 studio.py new "../My Studio" --title "My Studio"
```

On Windows, use `py -3` in place of `python3`. Edit the new folder’s first lesson, run `python3 studio.py build` there and open its `index.html`. The [editing guide](AGENTS.md) covers recordings, lesson order and sharing.

[MIT code license](LICENSE) · [CC BY 4.0 teaching materials and credits](NOTICE.md)
