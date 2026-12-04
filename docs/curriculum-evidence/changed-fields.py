"""Print exact authored changes from the audited revision as JSON Lines. Run from repository root."""
import csv
import io
import json
from pathlib import Path
import subprocess
import tarfile

import yaml

root = Path(__file__).parent
base = "c447170daf401fdfaf3adcffb4eee52dbccdc8f8"
paths = set()
for name in ("inventory.tsv", "prerequisite-inventory.tsv"):
    with (root / name).open() as stream:
        paths.update(row["path"] for row in csv.DictReader(stream, delimiter="\t"))
tracked = subprocess.check_output(["git", "diff", "--name-only", base, "--", "content", "labs"], text=True)
changed = sorted(paths.intersection(tracked.splitlines()))
if not changed:
    raise SystemExit(0)
archive = subprocess.check_output(["git", "archive", base, *changed])
missing = object()


def entry_map(items):
    if all(isinstance(item, dict) and isinstance(item.get("id"), str) for item in items):
        by_id = {item["id"]: item for item in items}
        if len(by_id) == len(items):
            return by_id
    return None


def delta(file, location, before, after):
    if before == after:
        return
    if isinstance(before, dict) and isinstance(after, dict):
        for key in sorted(before.keys() | after.keys()):
            delta(file, [*location, key], before.get(key, missing), after.get(key, missing))
        return
    if isinstance(before, list) and isinstance(after, list):
        a, b = entry_map(before), entry_map(after)
        if a is not None and b is not None:
            if list(a) != list(b):
                delta(file, [*location, "@order"], list(a), list(b))
            delta(file, location, a, b)
        else:
            for i in range(max(len(before), len(after))):
                delta(file, [*location, i], before[i] if i < len(before) else missing,
                      after[i] if i < len(after) else missing)
        return
    row = {"path": file, "field": location,
           "change": "added" if before is missing else "removed" if after is missing else "revised"}
    if before is not missing:
        row["original"] = before
    if after is not missing:
        row["current"] = after
    print(json.dumps(row, ensure_ascii=False))


with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
    for file in changed:
        old = tar.extractfile(file).read().decode()
        current = Path(file).read_text() if Path(file).is_file() else missing
        if file.endswith(".yaml"):
            delta(file, [], yaml.safe_load(old), yaml.safe_load(current) if current is not missing else missing)
        elif current != old:
            # Hunks preserve line-level anchors for lab code and prose without copying whole programs.
            diff = subprocess.check_output(["git", "diff", "--unified=1", base, "--", file], text=True)
            print(json.dumps({"path": file, "change": "revised", "patch": diff}, ensure_ascii=False))
