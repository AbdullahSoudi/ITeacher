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
Candidate run [47413006882](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47413006882) resolved both locks with zero reported advisories. All four candidate SHA-256 values verified on import; application manifests are byte-for-byte unchanged, package source host sets introduce no new hosts. 16 Composer package versions changed; npm resolved compatible transitive changes, including platform-specific packages. Key versions: Laravel 12.75.0, Guzzle 7.17.2, React Router DOM 7.18.7, Vite 7.3.8, Axios 1.22.0 and concurrently 9.2.5. React stays 19.x. Node CI runtime moves to 22. The temporary candidate workflow/helper are removed, and both application audits are now blocking. The committed lockfiles must pass the four application CI jobs before acceptance. No merge or deployment.

## Imported lock hashes

- composer.lock: `61a7ba9435c9db342476b6c424082b8d04ed4f34dd69f27274f1348558dce183`
- package-lock.json: `2296721cbd93fc4ae740524afc46ac1e42f5701c6c511043af6dab44dc889439`
