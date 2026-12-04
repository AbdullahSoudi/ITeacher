"""Verify SQLite backup/restore only for the disposable CI browser fixture."""
import os
import sqlite3
import sys
from pathlib import Path

root = Path(os.environ["RUNNER_TEMP"]).resolve()
source, target = (Path(value).resolve() for value in sys.argv[1:])
if os.getenv("GITHUB_ACTIONS") != "true" or source != root / "iteacher-browser.sqlite" or target != root / "iteacher-restore.sqlite":
    raise SystemExit("Refusing to operate on a non-CI database")
if not source.is_file() or target.exists():
    raise SystemExit("Invalid backup inputs")
tables = ("users", "courses", "lessons", "enrollments", "lesson_progress")
with sqlite3.connect(f"file:{source}?mode=ro", uri=True) as original:
    with sqlite3.connect(target) as restored:
        original.backup(restored)
        assert restored.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
        assert restored.execute("PRAGMA foreign_key_check").fetchall() == []
        for table in tables:
            expected = original.execute(f"SELECT COUNT(*) FROM {table}").fetchone()
            actual = restored.execute(f"SELECT COUNT(*) FROM {table}").fetchone()
            assert expected == actual, f"Restored count mismatch: {table}"
print("PASS: SQLite backup restores fixture counts, integrity and foreign keys")
