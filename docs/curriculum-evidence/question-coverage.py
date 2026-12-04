"""Reconcile recorded assessment IDs with pinned exercise banks; optional argument lists missing IDs."""
import argparse
import csv
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--missing", action="store_true")
parser.add_argument("--prerequisites", action="store_true", help="Count records for additional required math topics only")
args = parser.parse_args()
root = Path(__file__).resolve().parent
filename = "prerequisite-inventory.tsv" if args.prerequisites else "inventory.tsv"
with (root / filename).open() as ledger:
    items = {
        row["selector"]: row["path"]
        for row in csv.DictReader(ledger, delimiter="\t")
        if row["path"].startswith("content/exercises/")
    }
evidence = {}
for phase in ("blind", "review"):
    recorded = set()
    for report in (root / "questions").glob(f"*-{phase}.md"):
        recorded.update(re.findall(r"^- `([^`]+)`", report.read_text(), re.MULTILINE))
    evidence[phase] = recorded
    print(f"{phase}: {len(recorded & items.keys())} of {len(items)} pinned exercise IDs have a row")
both = evidence["blind"] & evidence["review"]
missing = sorted(items.keys() - both, key=lambda key: (items[key], key))
print(f"{len(items) - len(missing)} have both records; {len(missing)} still lack one or both")
if args.missing:
    for key in missing:
        print(items[key], key, sep="\t")
