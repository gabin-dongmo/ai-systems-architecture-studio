"""Compile editable lessons into the one local script the browser loads."""

from __future__ import annotations

import base64
import gzip
import hashlib
import io
import json
import math
import os
import re
import tempfile
import zlib
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

Record = dict[str, Any]
MANIFEST = "content/studio.json"
OUTPUT = "player/library.js"
RESERVED = re.compile(r"(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)", re.I)
MEDIA_TYPES = {
    ".mp4",
    ".webm",
    ".mp3",
    ".ogg",
    ".wav",
    ".m4a",
    ".aac",
    ".flac",
    ".opus",
}


def ensure(condition: object, message: str) -> None:
    if not condition:
        raise ValueError(message)


def valid_id(value: Any) -> str:
    if (
        not isinstance(value, str)
        or not re.fullmatch(r"[a-z0-9][a-z0-9._-]{0,63}", value)
        or value.endswith(".")
        or RESERVED.match(value)
    ):
        raise ValueError(
            f"Use a portable lowercase ID with letters, numbers, dots, dashes or underscores. Got {value!r}."
        )
    return value


def local(root: Path, name: str) -> Path:
    """Reject ambiguous paths and links before reading or writing a component."""
    path = root
    for part in name.split("/"):
        ensure(
            re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9._ -]*", part)
            and not part.endswith((".", " "))
            and not RESERVED.match(part),
            f"Invalid path {name!r}.",
        )
        path /= part
        ensure(
            not path.is_symlink(),
            f"Replace the link at {name} with a local file or folder.",
        )
    ensure(
        root.resolve() in path.resolve().parents,
        f"Use a file inside the studio for {name}.",
    )
    return path


def required(root: Path, name: str) -> Path:
    file = local(root, name)
    ensure(
        file.is_file() and file.stat().st_size,
        f"Missing or empty file {name}. Restore the file or change the reference.",
    )
    return file


def load_object(file: Path) -> Record:
    try:
        data = json.loads(file.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as e:
        raise ValueError(
            f"{file.name} line {e.lineno}, column {e.colno} — {e.msg}"
        ) from e
    if not isinstance(data, dict):
        raise ValueError(f"Expected a JSON object in {file.name}.")
    return data


def serialize(data: Any) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n"


def atomic_write(path: Path, value: str) -> None:
    """Never truncate a working file if the disk fills or the write fails."""
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(
            dir=path.parent, mode="w", encoding="utf-8", newline="\n", delete=False
        ) as f:
            tmp = Path(f.name)
            f.write(value)
            f.flush()
            os.fsync(f.fileno())
        tmp.replace(path)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)


def parse_markdown(text: str) -> tuple[str, list[str], list[str]]:
    blocks = re.split(r"(?m)^##[ \t]+", text.strip())
    title = blocks[0].strip()
    ensure(
        re.fullmatch(r"# [^\n]+", title) and title[2:].strip() and len(blocks) > 1,
        "Start lesson.md with # Title and add at least one ## Section followed by text.",
    )
    labels: list[str] = []
    body: list[str] = []
    for block in blocks[1:]:
        heading, _, paragraph = block.partition("\n")
        ensure(
            heading.strip() and paragraph.strip(),
            f"Add a heading and text for section {len(body) + 1} in lesson.md.",
        )
        labels.append(heading.strip())
        body.append(paragraph.strip())
    return title[2:].strip(), labels, body


def strings(value: Any, length: int) -> bool:
    return (
        isinstance(value, list)
        and len(value) == length
        and all(isinstance(v, str) for v in value)
    )


def seconds(value: Any) -> bool:
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def rich_assets(root: Path, key: str, row: Record, files: set[str]) -> None:
    ensure(
        len(row["s"]) == 20,
        "The architecture player needs 20 timed sections. Use the simple template for a different structure.",
    )
    for name, n in (("steps", 2), ("links", 3)):
        ensure(
            isinstance(row.get(name), list)
            and len(row[name]) == (4 if name == "steps" else 7)
            and all(strings(x, n) for x in row[name]),
            f"Check {name} arrays of length {n}.",
        )
    previous = -1.0
    ensure(isinstance(row.get("nav"), list) and row["nav"], "Missing drawing times.")
    for frame in row["nav"]:
        ensure(isinstance(frame, list) and len(frame) == 4, "Malformed drawing.")
        t, step, label, hits = frame
        ensure(
            seconds(t)
            and previous < t < row["duration"]
            and isinstance(step, int)
            and 0 <= step < 20
            and isinstance(label, str)
            and isinstance(hits, list),
            "Check drawing times and section numbers.",
        )
        for hit in hits:
            ensure(
                isinstance(hit, list)
                and len(hit) == 6
                and all(seconds(x) for x in hit[:4])
                and isinstance(hit[4], int)
                and 0 <= hit[4] < 20
                and isinstance(hit[5], str),
                "Check drawing coordinates.",
            )
        previous = t
    ensure(row["nav"][0][0] == 0, "Start the first drawing at zero.")
    ex = row.get("experiment")
    if ex is not None:
        ensure(
            isinstance(ex, dict)
            and isinstance(ex.get("values"), list)
            and ex["values"]
            and isinstance(ex.get("initial"), int)
            and 0 <= ex["initial"] < len(ex["values"])
            and isinstance(ex.get("result"), list)
            and len(ex["values"]) == len(ex["result"])
            and all(strings(v, 4) for v in ex["result"]),
            "Check experiment values and outputs.",
        )
    drawing(root, key, files)
    if ex is not None:
        drawing(root, key, files, ex)


def drawing(root: Path, key: str, files: set[str], ex: Record | None = None) -> None:
    kind, callback = (
        ("board", "studioDrawing") if ex is None else ("lab", "studioExperiment")
    )
    name = f"media/{key}.{kind}.js"
    source = required(root, name).read_text(encoding="utf-8").strip()
    start = f"window.{callback}("
    ensure(
        source.startswith(start) and source.endswith(");"),
        f"Unexpected drawing format in {name}.",
    )
    arguments = source.removeprefix(start).removesuffix(");")
    try:
        args = json.loads("[" + arguments + "]")
    except ValueError as exc:
        raise ValueError(f"Check the drawing data in {name}.") from exc
    ensure(
        len(args) == (3 if kind == "board" else 6)
        and args[0] == key
        and all(
            isinstance(x, str) and re.fullmatch(r"[a-zA-Z0-9+/=]+", x) for x in args[1:]
        ),
        f"Check the drawing ID and data in {name}.",
    )
    if kind == "lab" and isinstance(ex, dict):
        ensure(
            args[1] == ex.get("signature"),
            f"Check the experiment signature in {name}.",
        )
    for index in (1,) if kind == "board" else (2, 4):
        try:
            packed = base64.b64decode(args[index], validate=True)
            with gzip.GzipFile(fileobj=io.BytesIO(packed)) as data:
                raw = data.read(32 * 1024 * 1024 + 1)
        except (ValueError, EOFError, OSError, zlib.error) as exc:
            raise ValueError(f"Unreadable drawing in {name}.") from exc
        ensure(
            len(raw) <= 32 * 1024 * 1024
            and hashlib.sha256(raw).hexdigest() == args[index + 1],
            f"Check drawing size and checksum in {name}.",
        )
    files.add(name)


def words(item: Any, *keys: str) -> bool:
    return isinstance(item, dict) and all(
        isinstance(item.get(k), str) and item[k].strip() for k in keys
    )


def numbers(value: Any, length: int) -> bool:
    return (
        isinstance(value, list)
        and len(value) == length
        and all(type(x) in (int, float) and math.isfinite(x) for x in value)
    )


LAB_NUMBERS = {
    "estimate": ("visits", "requests", "peak", "size", "capacity"),
    "load": ("rate", "workers", "service"),
}


CHAIN_PERCENT = (99, 99.5, 99.9, 99.95, 99.99)
BOX_KINDS = ("person", "ours", "part", "store", "outside", "plain")


def diagram_view(view: Any) -> bool:
    """Boxes on a grid, with lines between them."""
    if not (
        words(view, "name", "note")
        and isinstance(view.get("boxes"), list)
        and bool(view["boxes"])
        and isinstance(view.get("lines"), list)
    ):
        return False
    for box in view["boxes"]:
        if not (
            words(box, "id", "name")
            and box.get("kind") in BOX_KINDS
            and numbers([box.get("col"), box.get("row")], 2)
            and min(box["col"], box["row"]) >= 0
        ):
            return False
    ids = [box["id"] for box in view["boxes"]]
    return len(ids) == len(set(ids)) and all(
        words(line, "from", "to")
        and line["from"] in ids
        and line["to"] in ids
        and line["from"] != line["to"]
        for line in view["lines"]
    )


def trace_event(event: Any) -> bool:
    """One step of a request, with an optional prediction before it."""
    if not words(event, "title") or event.get("who") not in ("user", "edge", "app", "data"):
        return False
    if not isinstance(event.get("body", ""), str):
        return False
    if "ms" in event and not (type(event["ms"]) is int and event["ms"] > 0):
        return False
    if "ask" not in event:
        return True
    ask = event["ask"]
    return (
        words(ask, "question")
        and isinstance(ask.get("choices"), list)
        and len(ask["choices"]) >= 2
        and all(words(x, "label", "feedback") for x in ask["choices"])
    )


def exercises(meta: Record, row: Record, sections: int) -> None:
    """Validate experiments and practice problems. player/kit.js draws them."""
    labs = meta.get("labs", [])
    ensure(isinstance(labs, list), "Use an array of labs.")
    for item in labs:
        ensure(
            words(item, "title", "prompt")
            and type(item.get("section")) is int
            and 1 <= item["section"] <= sections
            and item.get("kind") in ("trace", "chain", "diagram", "match", *LAB_NUMBERS),
            "Give each lab a section number, title, prompt and kind (trace, estimate, load, chain, diagram or match).",
        )
        if item["kind"] == "trace":
            runs = item.get("scenarios")
            ensure(
                isinstance(runs, list)
                and bool(runs)
                and all(
                    words(run, "name")
                    and isinstance(run.get("events"), list)
                    and run["events"]
                    and all(trace_event(x) for x in run["events"])
                    for run in runs
                ),
                "Give each trace scenario a name and events. Check who, title, body, ms and ask.",
            )
        elif item["kind"] == "chain":
            parts = item.get("parts")
            ensure(
                isinstance(parts, list)
                and bool(parts)
                and all(
                    words(part, "name") and part.get("percent") in CHAIN_PERCENT
                    for part in parts
                ),
                f"Give each part a name and a percent from {CHAIN_PERCENT}.",
            )
        elif item["kind"] == "match":
            options, items = item.get("options"), item.get("items")
            ensure(
                isinstance(options, list)
                and len(options) >= 2
                and strings(options, len(options))
                and isinstance(items, list)
                and bool(items)
                and all(
                    words(x, "text", "answer", "why") and x["answer"] in options
                    for x in items
                ),
                "Give a match lab at least two options, and items with text, answer and why.",
            )
        elif item["kind"] == "diagram":
            views = item.get("views")
            ensure(
                isinstance(views, list)
                and bool(views)
                and all(diagram_view(x) for x in views),
                "Give each diagram view a name, note, boxes and lines. Check box kinds and line ends.",
            )
        else:
            ensure(
                all(
                    numbers([item.get(key)], 1) and item[key] > 0
                    for key in LAB_NUMBERS[item["kind"]]
                ),
                f"Give this lab positive numbers: {', '.join(LAB_NUMBERS[item['kind']])}.",
            )
    problems = meta.get("problems", [])
    ensure(isinstance(problems, list), "Use an array of problems.")
    for item in problems:
        ensure(
            words(item, "kind", "prompt", "solution")
            and isinstance(item.get("hint", ""), str),
            "Give each problem a kind, prompt and solution.",
        )
        if "check" in item:
            check = item["check"]
            ensure(
                isinstance(check, dict)
                and isinstance(check.get("labels"), list)
                and bool(check["labels"])
                and strings(check["labels"], len(check["labels"]))
                and numbers(check.get("values"), len(check["labels"]))
                and numbers([check.get("tolerance", 0)], 1),
                "Give each check one number per label.",
            )
    row.update(labs=labs, problems=problems)


def lesson(root: Path, key: str, files: set[str]) -> Record:
    base = "content/lessons/" + key + "/lesson."
    files.update((base + "json", base + "md"))
    meta = load_object(required(root, base + "json"))
    ensure(meta.get("id", key) == key, "The folder name must match the lesson ID.")
    title, headings, text = parse_markdown(
        required(root, base + "md").read_text(encoding="utf-8-sig")
    )
    n = len(text)
    kind = meta.get("format", "simple")
    ensure(kind in ("simple", "architecture"), "Use simple or architecture for format.")
    simple = kind == "simple"
    descriptions = meta.get("descriptions", [""] * n)
    ensure(
        strings(descriptions, n),
        "Supply one description per section or omit descriptions.",
    )
    row: Record = dict(
        id=key,
        title=title,
        simple=simple,
        text=text,
        heads=list(map(list, zip(headings, descriptions))),
    )
    for field in ("subject", "topics", "question", "answer", "lang"):
        value = meta.get(field, "")
        ensure(isinstance(value, str), f"{field} must be text.")
        row[field] = value
    ensure(row["subject"].strip(), "Give the chapter a subject.")
    sources = meta.get("sources", [])
    ensure(isinstance(sources, list), "Use an array of source pairs.")
    for item in sources:
        ensure(strings(item, 2) and item[0].strip(), "Give each source a name and URL.")
        url = urlsplit(item[1])
        ensure(
            url.scheme in ("https", "http")
            and url.hostname
            and url.username is None
            and url.password is None,
            "Use a public HTTP or HTTPS source URL without credentials.",
        )
    row["sources"] = sources
    if "activity" in meta:
        activity = meta["activity"]
        ensure(
            isinstance(activity, dict)
            and isinstance(activity.get("prompt"), str)
            and activity["prompt"].strip(),
            "Give the activity a prompt.",
        )
        options = activity.get("choices")
        ensure(
            isinstance(options, list)
            and len(options) >= 2
            and all(
                isinstance(option, dict)
                and all(
                    isinstance(option.get(k), str) and option[k].strip()
                    for k in ("label", "feedback")
                )
                for option in options
            ),
            "Give the activity at least two choices with a label and feedback each.",
        )
        row["activity"] = activity
    exercises(meta, row, n)
    media = meta.get("media")
    row["media"] = media
    starts: Any
    duration: Any
    if media is None:
        ensure(simple, "Attach a local video to an architecture lesson.")
        starts = list(range(n))
        duration = n
    else:
        ensure(
            isinstance(media, str)
            and media.startswith("media/")
            and Path(media).suffix.lower() in MEDIA_TYPES,
            "Choose a local recording inside media/.",
        )
        required(root, media)
        files.add(media)
        starts = meta.get("starts", [0] if n == 1 else None)
        duration = meta.get("duration")
        ensure(
            isinstance(starts, list)
            and len(starts) == n
            and all(seconds(t) for t in starts)
            and starts[0] == 0
            and all(x < y for x, y in zip(starts, starts[1:])),
            "Set one increasing start time per section in starts, beginning with 0.",
        )
        ensure(
            seconds(duration) and duration > starts[-1],
            "Set duration in seconds beyond the final start time.",
        )
    row.update(s=starts, duration=duration)
    captions = f"media/{key}.vtt"
    if not simple or local(root, captions).exists():
        value = required(root, captions).read_text(encoding="utf-8-sig")
        ensure(
            value.startswith("WEBVTT") and "-->" in value, "Check the WebVTT captions."
        )
        files.add(captions)
        row["vtt"] = value
    if not simple:
        for field in ("steps", "links", "nav", "experiment"):
            row[field] = meta.get(field)
        rich_assets(root, key, row, files)
    return row


def compile_studio(root: Path, manifest: Record | None = None) -> tuple[str, set[str]]:
    config = manifest if manifest is not None else load_object(required(root, MANIFEST))
    ensure(config.get("version") == 1, "Expected studio.json version 1.")
    ensure(
        isinstance(config.get("tagline", ""), str), "Use text for the studio tagline."
    )
    key = valid_id(config.get("id"))
    title = config.get("title")
    ensure(isinstance(title, str) and title.strip(), "Give the studio a title.")
    ids = config.get("lessons")
    if not isinstance(ids, list) or not ids:
        raise ValueError("Keep at least one lesson in the studio.")
    files = {MANIFEST}
    rows = []
    seen: set[str] = set()
    for chapter in ids:
        valid_id(chapter)
        ensure(chapter not in seen, f"Duplicate lesson {chapter}.")
        seen.add(chapter)
        try:
            rows.append(lesson(root, chapter, files))
        except (ValueError, TypeError, KeyError, IndexError, OverflowError) as e:
            raise ValueError(f"Lesson {chapter} — {e}") from e
    views = []
    extra = "content/views.json"
    if local(root, extra).exists():
        views = json.loads(required(root, extra).read_text(encoding="utf-8"))
        ensure(
            isinstance(views, list) and len(views) == 3,
            "Check the three optional study views.",
        )
        files.add(extra)
        for view in views:
            ensure(
                isinstance(view, dict) and isinstance(view.get("sections"), list),
                "Check the study view sections.",
            )
            for entry in view["sections"]:
                ensure(
                    isinstance(entry, dict) and isinstance(entry.get("refs"), list),
                    "Each study section needs a refs list.",
                )
                entry["refs"] = [ref for ref in entry["refs"] if ref in seen]
                if "graph" in entry:
                    pic = "media/" + entry["graph"]["nameFile"] + ".webp"
                    required(root, pic)
                    files.add(pic)
        # A text-only course map needs no drawings.
        if local(root, "media/Cases.board.js").exists() or any(
            "graph" in e for view in views for e in view["sections"]
        ):
            drawing(root, "Cases", files)
    result = dict(
        id=key,
        title=title,
        tagline=config.get("tagline", ""),
        lessons=rows,
        views=views,
    )
    js = json.dumps(
        result, ensure_ascii=False, separators=(",", ":"), allow_nan=False
    ).replace("<", r"\u003c")
    return "window.STUDIO = " + js + ";\n", files
