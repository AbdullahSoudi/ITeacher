# P02 — Data integrity

Base: P01 functional verification commit 5d4fe4d. This is a stacked change; do not merge to main until P01 is accepted and the stacked PR is retargeted.

## Decisions

- The documented MVP uses SQLite. Partial unique indexes enforce exact non-null live phone/email uniqueness. Soft-deleted users may reuse phone/email values, but inactive users may not. No automatic data cleanup or identifier normalization is attempted. PostgreSQL syntax is supported by the migration but not tested; MySQL/SQL Server require an equivalent migration before use.
- Student codes keep their STU-XXXX format and are never allocated by counting rows. A transactional singleton sequence starts at the largest existing numeric code, including soft-deleted users. Existing student codes are not rewritten. The database's unique student_code index remains the last guard.
- Bulk enrollment accepts a list of 1–100 distinct existing non-deleted course IDs, checks again inside a transaction, and rolls back as a unit. Retrying an already enrolled course remains idempotent. Inactive courses/students may be enrolled by admins as before; they do not acquire student-side access until eligible.
- Automatic lesson ordering runs inside a write transaction with a course lock; explicit equal values remain legal and sort by ID. This preserves the PRD's manual ordering without rewriting existing values. The maximum supported order is 2147483647.
- SQLite uses IMMEDIATE transactions and a five-second busy timeout: reserve the write lock before reading in write transactions. PostgreSQL uses row locks but is not verified. The concurrency job uses independent PHP servers sharing a temporary SQLite file.

## Migration safety

Back up existing data before migration. Migration intentionally fails when duplicate live phone/email values exist or the existing code exceeds its supported integer range. Review and resolve duplicates explicitly; no records are deleted. Rollback removes the sequence and partial indexes, not user records.

## Acceptance

- Existing P01 tests and browser flows remain green.
- Feature tests exercise phone/email uniqueness, soft-delete reuse, code allocation/upgrade, enrollment validation/rollback and deterministic lesson ordering.
- Dashboard totals represent non-deleted entities, including inactive ones as the PRD specifies totals. Enrollments exclude deleted students/courses; completed progress excludes deleted students/lessons/courses but remains historical when an enrollment is revoked. No historical records are physically deleted.
- Multi-process checks exercise student allocation, duplicate phones, bulk enrollment, automatic lesson ordering and repeated completion. Their actual CI outcome must be inspected before approval.
- Remaining P02: migration review and verification, including any failures from the concurrency job.
- Dependency advisories from P01 remain a production blocker; this draft does not update application dependencies.
