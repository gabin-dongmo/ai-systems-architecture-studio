from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
import wave
import zipfile
from argparse import Namespace
from pathlib import Path
from unittest.mock import patch

import studio
from tools.library import atomic_write

ROOT = Path(__file__).resolve().parents[1]


class StudioCommands(unittest.TestCase):
    def setUp(self) -> None:
        folder = tempfile.TemporaryDirectory(prefix="Study with spaces ")
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "My Studio"
        self.command("new", str(self.path), "--title", "Light and shade", root=ROOT)

    def command(self, *args: str, root: Path | None = None, ok: bool = True) -> str:
        proc = subprocess.run(
            [sys.executable, str((root or self.path) / "studio.py"), *args],
            text=True,
            capture_output=True,
        )
        self.assertEqual(proc.returncode, 0 if ok else 1, proc.stdout + proc.stderr)
        return proc.stdout + proc.stderr

    def test_new_author_edit_reorder_and_restore(self) -> None:
        self.command("check")
        self.command("add", "draft", "--template", "osere")
        folder = self.path / "content/lessons/draft"
        md = folder / "lesson.md"
        md.write_text(
            "# A different topic\n\n## First step\n\nDiscuss the result.\n",
            encoding="utf-8",
        )
        self.command("check", ok=False)
        self.command("build")
        self.command("remove", "draft")
        self.assertTrue(md.exists())
        self.assertIn("Restored draft", self.command("add", "draft"))
        self.command("check")
        result = (self.path / "player/library.js").read_text(encoding="utf-8")
        self.assertIn("Discuss the result.", result)
        self.assertIn("Light and shade", result)
        self.assertNotIn("lost draft", result)

    def test_practice_choices_audio_timing_and_order(self) -> None:
        source = self.path / "content/lessons/first/lesson.json"
        config = json.loads(source.read_text(encoding="utf-8"))
        activity = config.pop("activity")
        config["activity"] = dict(prompt="Which way?", choices=activity["choices"][:1])
        source.write_text(json.dumps(config), encoding="utf-8")
        self.assertIn("choices", self.command("build", ok=False))
        with wave.open(str(self.path / "media/sample.wav"), "wb") as sound:
            sound.setparams((1, 1, 8000, 24000, "NONE", ""))
            sound.writeframes(bytes(24000))
        config.update(activity=activity, media="media/sample.wav", duration=3)
        for times in ([0, 0, 2], [0, 1], [0, 1, 3]):
            config["starts"] = times
            source.write_text(json.dumps(config), encoding="utf-8")
            self.command("build", ok=False)
        config["starts"] = [0, 1, 2]
        source.write_text(json.dumps(config), encoding="utf-8")
        self.command("build")
        self.command("add", "next")
        file = self.path / "content/studio.json"
        manifest = json.loads(file.read_text(encoding="utf-8"))
        manifest["lessons"] = ["next", "first"]
        file.write_text(json.dumps(manifest), encoding="utf-8")
        self.command("build")
        packed = self.path / "second.zip"
        self.command("pack", str(packed))
        with zipfile.ZipFile(packed) as z:
            self.assertIn("media/sample.wav", z.namelist())
            js = z.read("player/library.js").decode()
            data = json.loads(
                js.removeprefix("window.STUDIO = ").strip().removesuffix(";")
            )
            self.assertEqual([r["id"] for r in data["lessons"]], ["next", "first"])

    def test_interrupted_edit_preserves_prior_manifest_and_can_retry(self) -> None:
        manifest = self.path / "content/studio.json"
        original = manifest.read_bytes()
        lock = self.path / ".study-lock"
        lock.mkdir()
        self.assertIn("Another edit", self.command("add", "pending", ok=False))
        self.assertEqual(original, manifest.read_bytes())
        lock.rmdir()

        def interrupt(path: Path, value: str) -> None:
            if path.name == "library.js":
                raise OSError("Storage full")
            atomic_write(path, value)

        with (
            patch.object(studio, "ROOT", self.path),
            patch.object(studio, "atomic_write", interrupt),
            self.assertRaisesRegex(OSError, "Storage full"),
        ):
            studio.execute(Namespace(command="add", id="pending", template="blank"))
        self.assertEqual(original, manifest.read_bytes())
        self.assertFalse(lock.exists())
        self.command("check")
        self.command("add", "pending")
        self.command("check")

    def test_invalid_edit_leaves_player_intact(self) -> None:
        out = self.path / "player/library.js"
        old = out.read_bytes()
        for bad in ("../up", "a/b", "nul", "con.txt", "first.", "first", "FIRST"):
            self.command("add", bad, ok=False)
        self.command("remove", "first", ok=False)
        self.command("new", str(self.path), ok=False)
        (self.path / "content/lessons/first/lesson.md").write_text(
            "No title", encoding="utf-8"
        )
        self.command("build", ok=False)
        self.assertEqual(old, out.read_bytes())

    def test_local_media_and_sources(self) -> None:
        file = self.path / "content/lessons/first/lesson.json"
        config = json.loads(file.read_text(encoding="utf-8"))
        for media in (
            "https://example.com/movie.mp4",
            "media/../secret.mp4",
            "media/lost.mp4",
        ):
            config["media"] = media
            file.write_text(json.dumps(config), encoding="utf-8")
            self.command("build", ok=False)
        config.update(media=None, sources=[["Bad", "javascript:alert(1)"]])
        file.write_text(json.dumps(config), encoding="utf-8")
        self.command("build", ok=False)

    def test_pack_has_no_work_files_or_orphans(self) -> None:
        self.command("add", "extra")
        self.command("remove", "extra")
        (self.path / "media/private.mp4").write_bytes(b"private")
        (self.path / "state.json").write_text("personal", encoding="utf-8")
        archive = self.path.parent / "ready.zip"
        self.command("pack", str(archive))
        self.command("pack", str(archive), ok=False)
        with zipfile.ZipFile(archive) as z:
            self.assertTrue(
                {"index.html", "AGENTS.md", "player/library.js"} <= set(z.namelist())
            )
            self.assertFalse(
                any(
                    "private" in n or "extra/" in n or "state.json" in n
                    for n in z.namelist()
                )
            )
            z.extractall(self.path.parent / "extracted")
        self.command("check", root=self.path.parent / "extracted")

    def test_labs_and_problems_reject_bad_values(self) -> None:
        source = self.path / "content/lessons/first/lesson.json"
        original = json.loads(source.read_text(encoding="utf-8"))
        intro = {"section": 1, "title": "T", "prompt": "P"}
        event = {"who": "model", "title": "answers", "sent": 10}
        trace = {
            **intro,
            "kind": "trace",
            "scenarios": [{"name": "N", "events": [event]}],
        }
        steps = {**intro, "kind": "steps", "rate": 95, "count": 5, "base": 1, "added": 1}
        problem = {
            "kind": "Calculate",
            "prompt": "Add.",
            "solution": "1",
            "check": {"labels": ["Sum"], "values": [1], "tolerance": 0.5},
        }
        source.write_text(
            json.dumps({**original, "labs": [trace, steps], "problems": [problem]}),
            encoding="utf-8",
        )
        self.command("build")

        def run(**change: object) -> dict:
            return {**trace, "scenarios": [{"name": "N", "events": [{**event, **change}]}]}

        for bad in (
            {"labs": [{**trace, "section": 99}]},
            {"labs": [{**trace, "kind": "other"}]},
            {"labs": [{**trace, "scenarios": []}]},
            {"labs": [run(who="nobody")]},
            {"labs": [run(sent="many")]},
            {"labs": [run(ask={"question": "Q", "choices": []})]},
            {"labs": [{**steps, "rate": None}]},
            {"problems": [{**problem, "solution": ""}]},
            {"problems": [{**problem, "check": {"labels": ["Sum"], "values": []}}]},
        ):
            source.write_text(json.dumps({**original, **bad}), encoding="utf-8")
            self.command("build", ok=False)

    def test_code_labs(self) -> None:
        node = shutil.which("node")
        if not node:
            self.skipTest("Node.js unavailable")

        def run(*args: str) -> subprocess.CompletedProcess:
            return subprocess.run(
                [node, *args], cwd=self.path, capture_output=True, text=True, timeout=60
            )

        self.assertIn("release 412", run("labs/1.1/run.mjs").stdout)
        self.assertIn("step limit", run("labs/1.1/run.mjs", "stubborn").stdout)
        self.assertIn("6 to go", run("labs/1.1/check.mjs").stdout)
        self.assertEqual(run("labs/1.1/check.mjs", "solution").returncode, 0)
        self.assertEqual(run("labs/1.2/compare.mjs").stdout.count("missed"), 1)
        for mode, text in (
            ("stubborn", "repeated call"),
            ("wandering", "token limit"),
            ("slow", "time limit"),
            ("ask", "waiting for a person"),
        ):
            self.assertIn(text, run("labs/1.3/run.mjs", mode).stdout)
        self.assertIn("8 to go", run("labs/1.3/check.mjs").stdout)
        self.assertEqual(run("labs/1.3/check.mjs", "solution").returncode, 0)

    def test_corrupt_drawing_stops_packaging(self) -> None:
        source = self.path / "content/views.json"
        source.write_text(json.dumps([{"sections": []}] * 3), encoding="utf-8")
        board = self.path / "media/Cases.board.js"
        board.write_text(
            'window.studioDrawing("Cases","AAAA","bad");', encoding="utf-8"
        )
        archive = self.path.parent / "corrupt.zip"
        self.assertIn("Cases.board.js", self.command("pack", str(archive), ok=False))
        self.assertFalse(archive.exists())

    def test_symlink_is_rejected(self) -> None:
        md = self.path / "content/lessons/first/lesson.md"
        moved = md.with_suffix(".outside")
        shutil.move(str(md), str(moved))
        try:
            md.symlink_to(moved)
        except OSError:
            self.skipTest("Symbolic links unavailable")
        self.command("build", ok=False)
