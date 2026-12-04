#!/usr/bin/env python3
"""Safely extract the original HexCodec archive without executing its contents."""
from pathlib import Path, PurePosixPath
import stat
import sys
import zipfile

root = Path(__file__).resolve().parents[2]
archive = root / "hexcodec_engine_dec4 (3).zip"
if not archive.is_file():
    sys.exit(f"Missing archive: {archive.name}")

with zipfile.ZipFile(archive) as z:
    entries = []
    seen = set()
    for item in z.infolist():
        p = PurePosixPath(item.filename)
        if (p.is_absolute() or not p.parts or p.parts[0] != "hexcodec"
                or any(x in ("..", ".git") for x in p.parts)
                or "\\" in item.filename
                or stat.S_ISLNK(item.external_attr >> 16)):
            sys.exit(f"Unsafe archive entry: {item.filename}")
        target = root.joinpath(*p.parts)
        if not target.resolve().is_relative_to(root / "hexcodec"):
            sys.exit(f"Unsafe destination: {target}")
        if item.is_dir():
            continue
        if target in seen:
            sys.exit(f"Duplicate archive entry: {item.filename}")
        seen.add(target)
        if target.exists() and (not target.is_file() or target.read_bytes() != z.read(item)):
            sys.exit(f"Refusing to overwrite changed file: {target.relative_to(root)}")
        entries.append((item, target))
    bad = z.testzip()
    if bad:
        sys.exit(f"Corrupt archive entry: {bad}")
    for item, target in entries:
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            target.write_bytes(z.read(item))
        if target.read_bytes() != z.read(item):
            sys.exit(f"Verification failed: {item.filename}")
    print(f"Verified {len(entries)} extracted files. Original archive retained.")
