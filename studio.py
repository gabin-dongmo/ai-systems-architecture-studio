"""Open an offline studio or edit its collection. Uses only the Python standard library."""

from __future__ import annotations

import argparse
import shutil
import sys
import tempfile
import webbrowser
from contextlib import contextmanager, nullcontext
from pathlib import Path
from typing import Iterator

from tools.distribution import RUNTIME, pack, scaffold
from tools.library import (
    MANIFEST,
    OUTPUT,
    atomic_write,
    compile_studio,
    ensure,
    load_object,
    local,
    required,
    serialize,
    valid_id,
)

ROOT = Path(__file__).resolve().parent


def parser() -> argparse.ArgumentParser:
    app = argparse.ArgumentParser(
        description="Open or customize an offline study studio."
    )
    commands = app.add_subparsers(dest="command", required=True)
    commands.add_parser(
        "open", help="Validate, rebuild if needed, and open index.html."
    )
    commands.add_parser(
        "check", help="Check lesson files, local assets and the generated player data."
    )
    commands.add_parser("build", help="Refresh player/library.js after editing.")
    add = commands.add_parser("add", help="Add a lesson or restore one by ID.")
    add.add_argument("id")
    remove = commands.add_parser("remove", help="Unlist a lesson and keep its files.")
    remove.add_argument("id")
    new = commands.add_parser(
        "new", help="Create an independent studio in a new folder."
    )
    new.add_argument("folder", type=Path)
    new.add_argument("--title", default="My Study Studio")
    for command in (new, add):
        command.add_argument("--template", choices=("blank", "osere"), default="blank")
    export = commands.add_parser("pack", help="Build a portable ZIP of active lessons.")
    export.add_argument("file", type=Path)
    return app


@contextmanager
def exclusive() -> Iterator[None]:
    lock = ROOT / ".study-lock"
    try:
        lock.mkdir()
    except FileExistsError:
        raise ValueError(
            "Another edit is active. If it stopped, remove the empty .study-lock folder and retry."
        ) from None
    try:
        yield
    finally:
        lock.rmdir()


def change(args: argparse.Namespace) -> None:
    key = valid_id(args.id)
    file = required(ROOT, MANIFEST)
    prior = file.read_bytes()
    config = load_object(file)
    ids = config.get("lessons")
    if not isinstance(ids, list):
        raise ValueError("Check the lessons list in content/studio.json.")
    path = local(ROOT, "content/lessons/" + key)
    restoring = path.exists()
    if args.command == "add":
        ensure(key not in ids, f"{key} is already in the studio.")
        if not restoring:
            with tempfile.TemporaryDirectory(dir=path.parent) as temp:
                new = Path(temp) / key
                new.mkdir()
                for ext in ("md", "json"):
                    name = f"templates/{args.template}/lesson.{ext}"
                    shutil.copyfile(required(ROOT, name), new / ("lesson." + ext))
                new.rename(path)
        ids.append(key)
    else:
        ensure(key in ids, f"No active lesson named {key}.")
        ensure(len(ids) > 1, "Add a replacement before removing the last lesson.")
        ids.remove(key)
    js, _ = compile_studio(ROOT, config)
    ensure(
        file.read_bytes() == prior,
        "The manifest changed during the edit. Review it and retry.",
    )
    output = local(ROOT, OUTPUT)
    atomic_write(file, serialize(config))
    try:
        atomic_write(output, js)
    except BaseException:
        if file.read_bytes() == serialize(config).encode():
            atomic_write(file, prior.decode("utf-8"))
        raise
    if args.command == "remove":
        print(f"Unlisted {key}. Its files remain. Restore with studio.py add {key}.")
    elif restoring:
        print(f"Restored {key} with its saved files at the end of the lesson list.")
    else:
        print(
            f"Edit content/lessons/{key}/lesson.md and lesson.json, then run studio.py build."
        )


def execute(args: argparse.Namespace) -> None:
    for name in RUNTIME:
        required(ROOT, name)
    if args.command == "new":
        scaffold(ROOT, args.folder, args.title, args.template)
        print("Open", args.folder / "index.html")
        return
    if args.command in ("add", "remove"):
        with exclusive():
            change(args)
        return
    with nullcontext() if args.command == "check" else exclusive():
        manifest = required(ROOT, MANIFEST)
        prior = manifest.read_bytes()
        js, files = compile_studio(ROOT)
        ensure(
            manifest.read_bytes() == prior,
            "The manifest changed during the build. Check it and retry.",
        )
        output = local(ROOT, OUTPUT)
        matches = output.is_file() and output.read_bytes() == js.encode()
        if args.command == "check":
            ensure(
                matches,
                "The player data is stale. Run studio.py build, then check again.",
            )
        elif not matches:
            atomic_write(output, js)
        count = len(load_object(manifest)["lessons"])
        print(f"Ready · {count} {'lesson' if count == 1 else 'lessons'} · index.html")
        if args.command == "pack":
            pack(ROOT, args.file, files)
            print("Verified", args.file)
    if args.command == "open":
        page = ROOT / "index.html"
        if not webbrowser.open(page.as_uri()):
            print("Open this file in your browser:", page)


if __name__ == "__main__":
    try:
        execute(parser().parse_args())
    except (OSError, ValueError, OverflowError, KeyError, TypeError) as exc:
        print(f"Studio — {exc}", file=sys.stderr)
        sys.exit(1)
