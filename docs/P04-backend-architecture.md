# P04 — Backend architecture and student query efficiency

Base: verified P03 commit 4461e0f. Keep a Laravel modular monolith. Eloquent is the persistence abstraction; no generic repositories or artificial service per CRUD endpoint.

- Student CoursePolicy/LessonPolicy centralize role, activity, soft deletion and enrollment authorization.
- StudentAccounts, ManageEnrollment and CompleteLesson isolate transactional use cases. Progress and revoke share lock order (user, course, lesson where applicable); completion rechecks authorization inside the transaction.
- StudentLearningQueries handles read projections. Course summary uses database aggregates rather than one progress query per course; lesson detail looks up adjacent IDs with bounded result sets, and course detail only checks progress for its lessons.
- Explicit student JSON resources keep the unwrapped API contract and known fields; intentionally remove accidental nested course.lessons from a single lesson response. Admin CRUD contracts are unchanged.
- Four regression tests cover query count scaling, progress isolation, stable navigation, and independent policy enforcement.
- P06 query work begins here; no production-scale latency claim. UI architecture, mobile QA, session authentication and deployment work follow separately.

Verify all existing CI jobs and new tests before accepting. No main merge.
