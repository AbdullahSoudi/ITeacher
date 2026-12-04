# Portfolio release verification

Live demo: https://iteacher-demo-demo.up.railway.app/

Application snapshot: [d66d6c1](https://github.com/AbdullahSoudi/ITeacher/commit/d66d6c184bc0cff5ec23a16132adbffdadb4ace4).

## Automated verification

[CI run 47420891696](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47420891696): all four jobs passed, including 59 PHP tests (215 assertions), 35 JavaScript tests, nine local Chromium scenarios, 56 concurrent HTTP requests, dependency audits, production configuration checks and synthetic SQLite backup/restore.

Railway deployment `884ca541-ab64-479c-86d5-ef95e00c8a15` reached **SUCCESS**, pinned to application commit `d66d6c1`.

[Live HTTPS browser verification, run 47421268717](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47421268717) passed on the public URL:

- Teacher login, secure HttpOnly/SameSite cookie, real dashboard metrics, role guard, read-only form and API.
- Student login, real course and lesson navigation, YouTube iframe URL contract and rejected progress mutation.
- Mobile navigation and width checks; no uncaught page errors.
- Missing CSRF token rejected (419); unauthenticated API denied (401); wrong role and protected writes denied (403).

Seven genuine screenshots were captured as a workflow artifact. Three reviewed JPEGs are embedded in the README and checked into `docs/screenshots/`. Their Git blob hashes were checked against the imported bytes. The video check verifies the iframe contract, not actual media playback.

Screenshot source hashes reported by the runner:

- `01-welcome.jpg`: `c954c20cd930a3eb17be01e4e69a501428007ca43956f9e312950f4c0a44604f`
- `02-teacher-dashboard.jpg`: `13863900b8e0099c0530d2dcc1517eadc707851f92959104696a7b24c3ce2691`
- `05-student-courses.jpg`: `e1923b311e2c462d50d3fcd27b22db5042571cf3509c5c45bd03fbbed3d9329e`

## Scope and remaining limitations

The demo uses fictional data and blocks domain writes. Teacher and student role access, course navigation, and API authorization are genuine. Public educational YouTube links are illustrative; availability and playback depend on YouTube. No real student deployment, independent penetration test, production load benchmark or full WCAG audit has been performed. The service can sleep or stop if its hosting allowance is exhausted. Do not disclose real credentials in screenshots or documentation.

## CV-ready project description

**ITeacher — Full-Stack Learning Management System** | Laravel 12, PHP 8.4, React 19, SQLite, Docker, GitHub Actions

- Built an Arabic RTL learning platform with teacher and student workflows, course enrollment, video lessons and progress tracking.
- Implemented role-based access control, Sanctum session authentication, transactional data integrity and optimized database reads.
- Established automated backend, frontend, browser and concurrency checks; containerized and hosted an isolated full-stack portfolio demo on Railway.

Repository: https://github.com/AbdullahSoudi/ITeacher/tree/demo/railway-portfolio

The default branch remains unchanged until the owner approves the cumulative release.
