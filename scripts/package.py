#!/usr/bin/env python3
"""Build an installable Chrome extension ZIP, not a repository snapshot."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--tag", help="Optional release tag; must match manifest version")
parser.add_argument("--output", type=Path, default=ROOT / "dist")
args = parser.parse_args()
manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
version = manifest["version"]
if args.tag is not None and args.tag != f"v{version}":
    parser.error(f"Tag {args.tag} does not match manifest version v{version}")
files = [
    "manifest.json", "background.js", "content.js", "core.js", "file-store.js",
    "options.html", "options.css", "options.js", "使用说明.txt", "LICENSE",
    *[f"icons/icon-{n}.png" for n in (16, 32, 48, 128)]
]
for file in files:
    if not (ROOT / file).is_file():
        parser.error(f"Missing extension file: {file}")
args.output.mkdir(parents=True, exist_ok=True)
destination = args.output / f"LinkCollector_v{version}.zip"
with ZipFile(destination, "w", compression=ZIP_DEFLATED) as archive:
    for file in files:
        archive.write(ROOT / file, f"LinkCollector/{file}")
with ZipFile(destination) as archive:
    assert archive.testzip() is None
    assert set(archive.namelist()) == {f"LinkCollector/{file}" for file in files}
digest = hashlib.sha256(destination.read_bytes()).hexdigest()
destination.with_suffix(".zip.sha256").write_text(f"{digest}  {destination.name}\n", encoding="ascii")
print(destination)
print(digest)
