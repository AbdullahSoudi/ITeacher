# P02 — Data integrity (first slice)

Base: P01 functional verification commit 5d4fe4d. This is a stacked change; do not merge to main until P01 is accepted and the stacked PR is retargeted.

## Decisions

- The documented MVP uses SQLite. Partial unique indexes enforce exact non-null live phone/email uniqueness. Soft-deleted users may reuse phone/email values, but inactive users may not. No automatic data cleanup or identifier normalization is attempted. PostgreSQL syntax is supported by the migration but not tested; MySQL/SQL Server require an equivalent migration before use.
- Student codes keep their STU-XXXX format and are never allocated by counting rows. A transactional singleton sequence starts at the largest existing numeric code, including soft-deleted users. Existing student codes are not rewritten. The database's unique student_code index remains the last guard.
- Bulk enrollment accepts a list of 1–100 distinct existing non-deleted course IDs, checks again inside a transaction, and rolls back as a unit. Retrying an already enrolled course remains idempotent. Inactive courses/students may be enrolled by admins as before; they do not acquire student-side access until eligible.
- Equal lesson order values are sorted by ID as a stable tie-breaker. Unique lesson order and a reorder workflow are deferred because existing UI allows manual ordering and may contain duplicates.
- SQLite busy timeout defaults to five seconds. Real multi-process race testing remains necessary; feature tests exercise invariants, not a concurrency proof.

## Migration safety

Back up existing data before migration. Migration intentionally fails when duplicate live phone/email values exist or the existing code exceeds its supported integer range. Review and resolve duplicates explicitly; no records are deleted. Rollback removes the sequence and partial indexes, not user records.

## Acceptance

- Existing P01 tests and browser flows remain green.
- Feature tests exercise phone/email uniqueness, soft-delete reuse, code allocation/upgrade, enrollment validation/rollback and deterministic lesson ordering.
- Remaining P02: concurrent allocation/enrollment validation on a file-backed SQLite database, ordering write policy, historical counts semantics and migration review.
- Dependency advisories from P01 remain a production blocker; this draft does not update application dependencies.
