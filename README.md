# AI Systems Architecture Studio

AI Systems Architecture Studio plays narrated lessons in your browser and lets you explore interactive diagrams offline. You can study AI systems architecture or use the player to build a studio for a subject of your own.

| Choose one download | What you’ll get |
| --- | --- |
| [Complete library · 1.42 GB](https://github.com/nnennandukwe/ai-systems-architecture-studio/releases/download/v1.0.0/AI-Systems-Architecture-Studio-Complete-v1.0.0.zip) | 120 lessons across 17 subjects, nearly 30 hours of narration and the editing tools |
| [Starter · 24 MB](https://github.com/nnennandukwe/ai-systems-architecture-studio/releases/download/v1.0.0/AI-Systems-Architecture-Studio-Starter-v1.0.0.zip) | Two lessons, **The agent harness** and **Workload characterization**, with the same player and editing tools |

**Extract the ZIP and open `index.html` in your browser.** Keep the folders together. There’s nothing to install for playback. If you’ve cloned or forked this repository, you already have the starter in your local copy.

## 1. Study AI systems architecture

Select **Play all** to listen hands-free. For hands-on practice, open **Experiment**, change an input and compare the results. Pause a lesson to inspect the diagram, follow the transcript or take notes. External readings need an internet connection.

To have a coding agent open the studio, give it access to the extracted folder and copy this prompt.

```text
Read AGENTS.md and run this studio locally. Open it in my browser
and show me where to start listening or try an experiment.
```

![The agent harness lesson with a four-step diagram, captions and controls for inspecting each step.](preview.png)

Your notes and progress stay in your browser. Before moving the folder or switching browsers, select **My progress → Back up progress**. Restore the backup in the same edition.

## 2. Build your own studio

Download the starter ZIP, clone the repository or select **Use this template** on GitHub. Give your coding agent the local folder and replace the topic in this prompt with your own.

```text
Read AGENTS.md and use this project as inspiration for a local
study studio about urban ecology. Create it in a new folder and
leave the original intact. Design three short lessons, each with
a field observation and a practice question with feedback.
Adapt the layout and colors to the topic. Open the new studio
offline, test each lesson and show me how to add or remove one.
```

If you’d like to edit it yourself, run this command from the project folder with Python 3.9 or newer.

```sh
python3 studio.py new "../My Studio" --title "My Studio"
```

In the new folder, edit `content/lessons/first/lesson.md` and `lesson.json`. Run `python3 studio.py build` there and open its `index.html`. On Windows, use `py -3` in place of `python3`.

The [editing guide](AGENTS.md) covers lesson order, recordings, visual design and packaging your own ZIP.

[MIT code license](LICENSE) · [CC BY 4.0 teaching materials and credits](NOTICE.md)
