# ITeacher remediation — acceptance record

## Verified stages and review order

| Phase | PR | Evidence |
| --- | --- | --- |
| P01 security and critical defects | #1 | CI 47409186040 |
| P02 data integrity and concurrency | #2 | CI 47410453980 |
| P03 dependency security | #3 | CI 47413315321 |
| P04 architecture and learning queries | #4 | CI 47414134548 |
| P05 frontend state and accessibility | #5 | CI 47414438777 |
| P06 projections and lookup indexes | #6 | CI 47414727700 |
| P07 secure sessions and production safeguards | #7 | [CI 47416004074](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47416004074) |

The changes are stacked in this order, not merged into main. Earlier stages have passed their isolated CI, but the last branch is the integrated release candidate. Use the final branch for cumulative verification; do not treat the intermediate P01/P02 branches as release candidates because they intentionally predate security dependency updates. Review and merge sequentially only after owner approval (or explicitly approve a single cumulative PR). Do not squash an earlier stacked branch without reviewing how its descendants will be retargeted/rebased.

## Integrated verification

Commit `925f58c` passed all four CI jobs: 55 backend tests (195 assertions), 35 frontend tests, nine Chromium scenarios, 56 concurrent HTTP requests, both dependency audits, production preflight and disposable SQLite backup/restore. This records the verified application snapshot; later documentation-only edits do not constitute new test evidence until their own CI runs complete.

## Remaining environment-dependent requirements

- Rotate all real credentials previously committed or shared; do not assume deleting scratch files cleaned Git history. Review history and secret exposure independently; history rewriting is an owner decision.
- Run the production runbook against the actual host, TLS/proxy configuration and a backed-up copy of real data. Resolve any duplicate live identifiers before migration.
- Confirm real YouTube embed playback and mobile devices beyond the tested Chromium viewport. Unlisted links are shareable by design; this is not DRM.
- SQLite is the tested database engine. PostgreSQL syntax is present but not tested; MySQL/SQL Server require explicit migration work.
- Dependency audits reflect known advisories at run time, not a penetration test; no independent penetration test, full WCAG conformance or production load benchmark was performed.
- Continue incremental admin feature decomposition and lint/static analysis beyond the added PHP syntax gate as project complexity warrants.

No production deployment, real-data migration, credential rotation, history rewrite or main merge has been performed.

## Portfolio release

The isolated public demo is implemented on `demo/railway-portfolio` (PR #8). [CI 47420891696](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47420891696) passed all four jobs on `d66d6c1`: 59 backend tests (215 assertions), 35 frontend tests, nine local Chromium scenarios, 56 concurrent requests and zero reported dependency advisories. The real application is hosted in a synthetic, read-only demo environment, not a real-student production environment. See [portfolio verification](portfolio-verification.md).
