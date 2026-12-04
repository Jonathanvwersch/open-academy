"""Inventory pinned Git objects. Requires Python 3 and PyYAML. Run from repository root."""
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile

import yaml

BASE = "c447170daf401fdfaf3adcffb4eee52dbccdc8f8"
OUT = Path(__file__).parent
archive = subprocess.check_output(["git", "archive", BASE, "content", "labs"])
with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
    blobs = {member.name: tar.extractfile(member).read() for member in tar if member.isfile()}
docs = {path: yaml.load(blob, Loader=yaml.SafeLoader) for path, blob in blobs.items()
        if path.startswith("content/") and path.endswith(".yaml")}
courses = {doc["id"]: doc for path, doc in docs.items()
           if path.startswith("content/courses/") and doc["subject"] == "ai"}
units = [unit for course in courses.values() for unit in course["units"]]
topics = {topic for unit in units for topic in unit["concepts"]}
papers = {paper for unit in units for paper in unit.get("papers", [])}
projects = {unit["project"] for unit in units if "project" in unit}

rows = []
def record(path, selector, item):
    source = item if isinstance(item, bytes) else json.dumps(
        item, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
    rows.append((path, selector, hashlib.sha256(source).hexdigest()))

for path, doc in sorted(docs.items()):
    parent, name = Path(path).parent.name, Path(path).stem
    if parent == "courses" and name in courses:
        record(path, "course", doc)
    elif parent == "concepts":
        for item in doc["concepts"]:
            if item["id"] in topics:
                record(path, item["id"], item)
    elif parent == "lessons" and doc["concept"] in topics:
        for field, value in doc.items():
            if field == "knowledge_points":
                for step in value:
                    for key, block in step.items():
                        record(path, f'{step["id"]}/{key}', block)
            else:
                record(path, field, value)
    elif parent == "exercises" and doc["concept"] in topics:
        for item in doc["exercises"]:
            record(path, item["id"], item)
    elif parent == "papers" and name in papers or parent == "projects" and name in projects:
        for field, value in doc.items():
            record(path, field, value)
    elif parent == "multisteps" and doc["course"] in courses:
        record(path, "context", {key: value for key, value in doc.items() if key != "parts"})
        for part in doc["parts"]:
            record(path, part["exercise"]["id"], part)
    elif path in ("content/notation.yaml", "content/curriculum.yaml"):
        record(path, "shared registry", doc)
for path, data in sorted(blobs.items()):
    if path.startswith("labs/") and path.split("/")[1] in projects:
        record(path, "file", data)
assert len(rows) == len({(path, key) for path, key, _ in rows})
with (OUT / "inventory.tsv").open("w") as output:
    writer = csv.writer(output, delimiter="\t", lineterminator="\n")
    writer.writerow(("path", "selector", "sha256"))
    writer.writerows(rows)
print(len(rows), "inventory records;", len(topics), "topics;", len(papers), "papers;", len(projects), "projects")
