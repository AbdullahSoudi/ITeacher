# P06 — Query and payload efficiency

- P04 replaced the per-course progress N+1 with database aggregates and bounded previous/next lookups; a query-count regression test compares one course with 21.
- P05 lazy-loads private route chunks and fetches independent admin detail requests concurrently.
- P06 adds a bounded 100-item lightweight course-options projection (the previous selector retrieved 15 full course summaries per request), deterministic ordering for lists, and supporting course-first/lesson-first indexes plus list indexes. Admin enrollment counts align with the live relationships.
- New feature tests cover pagination/projection, counts and reversible indexes. Existing browser scenario must still find courses beyond the original first page.
- Query count and payload improvements are verified with tests, not a claim about production response times. The selector still fetches all option pages for the small MVP; server-side search/virtualization would be appropriate if the catalog grows substantially. No Redis or microservices.

SQLite is the verified target. Back up before migration. No deployment or main merge.
