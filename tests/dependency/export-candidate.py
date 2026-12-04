"""Temporary CI handoff of public dependency manifests and lockfiles."""
import hashlib
import json
import sys
from pathlib import Path

ALLOWED = {"composer.json", "composer.lock", "package.json", "package-lock.json"}

for name in sys.argv[1:]:
    if name not in ALLOWED:
        raise SystemExit("Unexpected candidate path")
    raw = Path(name).read_bytes()
    content = raw.decode("utf-8")
    json.loads(content)
    chunks = [content[i:i+1500] for i in range(0, len(content), 1500)]
    print("CANDIDATE_META " + json.dumps({
        "path": name, "chunks": len(chunks), "sha256": hashlib.sha256(raw).hexdigest()
    }, ensure_ascii=True), flush=True)
    for index, chunk in enumerate(chunks):
        print("CANDIDATE_DATA " + json.dumps({
            "path": name, "index": index, "text": chunk
        }, ensure_ascii=True), flush=True)
