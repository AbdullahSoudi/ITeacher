# Portfolio release verification

Live demo: https://iteacher-demo-demo.up.railway.app/

Application snapshot: [d66d6c1](https://github.com/AbdullahSoudi/ITeacher/commit/d66d6c184bc0cff5ec23a16132adbffdadb4ace4).

## Automated verification

[CI run 47420891696](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47420891696): all four jobs passed, including 59 PHP tests (215 assertions), 35 JavaScript tests, nine local Chromium scenarios, 56 concurrent HTTP requests, dependency audits, production configuration checks and synthetic SQLite backup/restore.

Railway deployment 884ca541-ab64-479c-86d5-ef95e00c8a15 is pinned to the application snapshot above. The earlier demo deployment (de49fc2) reached SUCCESS and served teacher/student API requests successfully. The portfolio smoke workflow checks the new public HTTPS instance independently and captures real screenshots.

## Scope and remaining limitations

The demo uses fictional data and blocks domain writes. Teacher and student role access, course navigation, and API authorization are genuine. Public educational YouTube links are illustrative; availability and playback depend on YouTube. No real student deployment, independent penetration test, production load benchmark or full WCAG audit has been performed. The service can sleep or stop if its hosting allowance is exhausted. Do not disclose real credentials in screenshots or documentation.

## CV-ready project description

**ITeacher — Full-Stack Learning Management System** | Laravel 12, PHP 8.4, React 19, SQLite, Docker, GitHub Actions

- Built an Arabic RTL learning platform with teacher and student workflows, course enrollment, video lessons and progress tracking.
- Implemented role-based access control, Sanctum session authentication, transactional data integrity and optimized database reads.
- Established automated backend, frontend, browser and concurrency checks; containerized and hosted an isolated full-stack portfolio demo on Railway.

Repository: https://github.com/AbdullahSoudi/ITeacher/tree/demo/railway-portfolio

The default branch remains unchanged until the owner approves the cumulative release.
