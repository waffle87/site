#!/usr/bin/env python3

"""
Scan the photos/ directory and write photos.json for photos.html.

Usage:
    python3 generate_photos.py
    python3 generate_photos.py /path/to/photos /path/to/photos.json
"""

import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".bmp"}


def scan(directory):
    """Return {"images": [...], "folders": {name: node}} for a directory."""
    node = {"images": [], "folders": {}}
    if not directory.is_dir():
        return node
    entries = sorted(directory.iterdir(), key=lambda p: p.name.lower())
    for entry in entries:
        if entry.name.startswith("."):
            continue
        if entry.is_dir():
            node["folders"][entry.name] = scan(entry)
        elif entry.is_file() and entry.suffix.lower() in IMAGE_EXTENSIONS:
            node["images"].append(entry.name)
    return node


def count_images(node):
    return len(node["images"]) + sum(
        count_images(child) for child in node["folders"].values()
    )


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "photos_dir",
        nargs="?",
        type=Path,
        default=Path(__file__).resolve().parent / "photos",
        help="directory to scan (default: %(default)s)",
    )
    parser.add_argument(
        "output",
        nargs="?",
        type=Path,
        default=Path(__file__).resolve().parent / "photos.json",
        help="JSON index to write (default: %(default)s)",
    )
    args = parser.parse_args(argv)

    if not args.photos_dir.is_dir():
        print(
            f"warning: {args.photos_dir} does not exist; writing an empty index",
            file=sys.stderr,
        )

    tree = scan(args.photos_dir)
    payload = json.dumps(tree, ensure_ascii=False, indent=2) + "\n"

    args.output.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(
        dir=str(args.output.parent), prefix=args.output.name + ".", suffix=".tmp"
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as tmp:
            tmp.write(payload)
        os.replace(tmp_name, args.output)
    except BaseException:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise

    print(f"Wrote {args.output} ({count_images(tree)} image(s))")
    return 0


if __name__ == "__main__":
    sys.exit(main())
