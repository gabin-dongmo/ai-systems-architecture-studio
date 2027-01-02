"""Small, explicit file list for a portable ZIP or a clean studio."""

from __future__ import annotations

import os
import shutil
import tempfile
import uuid
import zipfile
from pathlib import Path

from .library import (
    MANIFEST,
    OUTPUT,
    atomic_write,
    compile_studio,
    ensure,
    required,
    serialize,
)

LABS = (
    "labs/package.json",
    "labs/1.1/exercise.mjs",
    "labs/1.1/check.mjs",
    "labs/1.1/solution.mjs",
    "labs/1.2/pool.mjs",
    "labs/1.2/service.mjs",
    "labs/1.2/run.mjs",
    "labs/1.2/exercise.mjs",
    "labs/1.2/check.mjs",
    "labs/1.2/solution.mjs",
    "labs/1.3/targets.mjs",
    "labs/1.3/run.mjs",
    "labs/1.3/exercise.mjs",
    "labs/1.3/check.mjs",
    "labs/1.3/solution.mjs",
    "labs/1.4/exercise.mjs",
    "labs/1.4/check.mjs",
    "labs/1.4/draw.mjs",
    "labs/1.4/solution.mjs",
    "labs/2.1/regions.mjs",
    "labs/2.1/exercise.mjs",
    "labs/2.1/check.mjs",
    "labs/2.1/solution.mjs",
    "labs/2.1/cloud.mjs",
)
RUNTIME = ("index.html", "player/studio.js", "player/studio.css", "player/Virgil.woff2", "player/kit.js")
BASE = (
    *RUNTIME,
    "LICENSE",
    "NOTICE.md",
    "licenses/CC-BY-4.0.txt",
    "licenses/Virgil-font.txt",
    "licenses/Virgil-LICENSE.md",
    *LABS,
    "AGENTS.md",
    "README.md",
    "templates/README.md",
    "studio.py",
    "tools/__init__.py",
    "tools/library.py",
    "tools/distribution.py",
    "tests/test_studio.py",
    "pyproject.toml",
    *(
        f"templates/{style}/lesson.{ext}"
        for style in ("blank", "osere")
        for ext in ("md", "json")
    ),
)


def scaffold(root: Path, target: Path, title: str, template: str) -> None:
    ensure(title.strip(), "Choose a title.")
    ensure(
        not target.exists() and not target.is_symlink(),
        "Choose a new folder. The destination already exists.",
    )
    ensure(target.parent.is_dir(), "Create the parent folder first.")
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        new = Path(tmp) / "studio"
        for name in BASE:
            dest = new / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(required(root, name), dest)
        readme = (new / "templates/README.md").read_text(encoding="utf-8")
        atomic_write(
            new / "README.md",
            readme.replace("# My Study Studio", "# " + title.strip(), 1),
        )
        (new / "media").mkdir()
        shutil.copytree(new / "templates" / template, new / "content/lessons/first")
        config = dict(
            version=1,
            id="studio-" + uuid.uuid4().hex[:12],
            title=title.strip(),
            lessons=["first"],
        )
        atomic_write(new / MANIFEST, serialize(config))
        js, _ = compile_studio(new)
        atomic_write(new / OUTPUT, js)
        ensure(not target.exists(), "The destination changed. Choose an empty path.")
        new.rename(target)


def pack(root: Path, target: Path, files: set[str]) -> None:
    ensure(target.suffix.lower() == ".zip", "Choose a .zip file.")
    ensure(
        not target.exists() and not target.is_symlink(),
        "Choose a new ZIP name to keep the existing file.",
    )
    names = sorted(files.union(BASE, {OUTPUT}))
    if "](preview.png)" in required(root, "README.md").read_text(encoding="utf-8"):
        names.append("preview.png")
    if (root / "media").is_dir() and not any(n.startswith("media/") for n in names):
        names.append("media/")
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        part = Path(tmp) / "download.part"
        with zipfile.ZipFile(
            part, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=6
        ) as z:
            for name in names:
                if name.endswith("/"):
                    z.writestr(name, b"")
                    continue
                # MP4 and audio are already compressed. Stream them from disk.
                kind = (
                    zipfile.ZIP_STORED
                    if name.endswith((".mp4", ".webm", ".mp3", ".m4a", ".ogg", ".webp"))
                    else zipfile.ZIP_DEFLATED
                )
                z.write(required(root, name), name, compress_type=kind)
        with zipfile.ZipFile(part) as z:
            ensure(
                z.testzip() is None,
                "ZIP verification failed. Check the source files and retry.",
            )
            js, active = compile_studio(root)
            ensure(
                files == active and z.read(OUTPUT) == js.encode(),
                "Content changed during packaging. Rebuild before retrying.",
            )
        try:
            os.link(part, target)
        except FileExistsError:
            raise ValueError(
                "The destination changed. Choose a new ZIP name."
            ) from None
        except OSError:
            # Some removable disks don't support hard links.
            with target.open("xb") as dst:
                try:
                    with part.open("rb") as src:
                        shutil.copyfileobj(src, dst)
                except BaseException:
                    dst.close()
                    target.unlink(missing_ok=True)
                    raise
