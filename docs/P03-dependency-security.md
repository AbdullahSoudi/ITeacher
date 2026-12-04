# P03 — Dependency security remediation

## Baseline
P02 commit 5617464 passed all four CI jobs (run 47410453980). The audit reports from that run identified 83 Composer advisory entries across 12 packages (1 critical, 17 high, 43 medium, 10 low, 12 unclassified) and 17 npm affected package entries (2 critical, 11 high, 2 moderate, 2 low). These are scanner findings, not verified exploitability in this application; the two totals use different counting conventions.

## Resolution policy
- Keep PHP 8.4, Laravel 12, React 19, React Router 7 and Vite 7; no unapproved major upgrades.
- Resolve Composer's advisory-bearing packages with their required dependencies and minimal unrelated changes. Use npm audit fix without force, with lifecycle scripts disabled during candidate generation.
- Candidate generation is isolated on a same-repository draft PR runner with read-only contents access, no deployment secrets, and no direct push permission.
- The temporary resolver emits only public dependency manifests and lockfiles. Review the exact dependency diff and candidate audits before committing the generated files. Remove this temporary workflow and helper after importing the candidate.
- Run all existing regression jobs on the actual committed lockfiles. Make security audits blocking once clean. A green functional CI is not equivalent to a clean dependency audit.
- Do not deploy until critical/high findings are resolved or explicitly assessed and accepted, credential rotation is completed, and remaining authentication/security work is reviewed.

## Status
Candidate resolution pending. No dependency versions changed by this initial commit. No merge or deployment.
