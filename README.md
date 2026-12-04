# ITeacher

**An access-controlled learning management system for independent teachers.**

ITeacher brings student accounts, course enrollment, video lessons and progress tracking into a single Arabic, right-to-left web application. Teachers manage their classes through an admin dashboard, while students access only their assigned active courses.

[**Live Demo — try it now**](https://iteacher-demo-demo.up.railway.app/) · [Features](#features) · [Architecture](#architecture) · [Getting started](#getting-started) · [API](#api-overview) · [Testing](#testing-and-quality-gates) · [Deployment](#deployment)

> **Portfolio release:** Real full-stack public demo on Railway, with synthetic data and read-only domain access. [CI evidence](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47420891696) · [Engineering review](docs/REMEDIATION-STATUS.md). The application has not been deployed with real student data.

## Live demo

**[Open ITeacher on Railway](https://iteacher-demo-demo.up.railway.app/)** — choose Teacher or Student, no credentials needed.

The public showcase runs the real Laravel API and React interface with fictional SQLite data. It intentionally disables domain writes (including password resets, enrollment changes and progress updates) on the server. The full application supports these actions locally with authorized accounts. The demo can sleep between visits; its first request may take longer, and availability is subject to the hosting plan.

See [demo design and safety](docs/DEMO.md).

## Application preview

Real Chromium screenshots of the [deployed demo](https://iteacher-demo-demo.up.railway.app/) with fictional data, captured in [live verification run 47421268717](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47421268717).

![ITeacher welcome page and one-click role selection](docs/screenshots/01-welcome.jpg)

| Teacher dashboard | Student courses |
| --- | --- |
| ![Teacher dashboard with real database metrics](docs/screenshots/02-teacher-dashboard.jpg) | ![Student course catalog and progress tracking](docs/screenshots/05-student-courses.jpg) |

## Engineering highlights

| Area | Implementation |
| --- | --- |
| Authorization | Sanctum HttpOnly sessions, CSRF, role middleware, resource policies, account-version revocation |
| Data integrity | Transactional student-code allocation, unique constraints, bulk enrollment and idempotent completion |
| Performance | SQL aggregates, supporting indexes, paginated projections, lazy-loaded React routes |
| Quality | 59 PHP tests, 35 JavaScript tests, Chromium regressions, 56 concurrent HTTP requests and blocking dependency audits |
| Delivery | Multi-stage Docker build, Apache public document root, Railway HTTPS demo and release runbook |

See the [portfolio verification record](docs/portfolio-verification.md) for commit-specific test evidence and demo limitations.

## Features

| Teacher / Admin | Student |
| --- | --- |
| Create, edit, disable and soft-delete student accounts | Sign in with a generated student code and password |
| Reset passwords and revoke existing sessions | View assigned active courses and course progress |
| Manage courses, lessons and lesson order | Watch embedded YouTube lessons |
| Assign or revoke course access | Navigate between lessons |
| View dashboard totals and enrollment details | Mark lessons complete and track progress |

- Arabic RTL interface with responsive navigation and keyboard-accessible dialogs.
- Secure first-party browser sessions with server-side authorization.
- Transactional student code allocation, atomic bulk enrollment and idempotent lesson completion.
- Historical completion records remain available for otherwise live entities after enrollment revocation. Dashboard totals include inactive, non-deleted entities.

## Technology stack

| Layer | Technology |
| --- | --- |
| Backend | PHP 8.4, Laravel 12 |
| Authentication | Laravel Sanctum 4, HttpOnly sessions and optional bearer API |
| Frontend | React 19, React Router 7, Tailwind CSS 4 |
| Build tooling | Vite 7, Node.js 22 |
| Database | SQLite |
| Verification | PHPUnit, Node.js test runner, Playwright / Chromium, GitHub Actions |

Application dependencies are pinned by `composer.lock` and `package-lock.json`. SQLite is the verified database target; other database engines are not certified by the test suite.

## Architecture

ITeacher is a Laravel modular monolith serving a same-origin React single-page application. HTTP controllers coordinate requests, actions encapsulate transactional use cases, policies enforce access, queries build read projections, and resources define student-facing API responses. Eloquent provides persistence without redundant generic repository abstractions.

```mermaid
flowchart TD
    A["React SPA · Admin / Student"] --> B["Laravel routes · Sanctum · CSRF"]
    B --> C["Controllers · Form Requests"]
    C --> D["Policies"]
    C --> E["Actions · Transactional use cases"]
    C --> F["Queries · Read projections"]
    E --> G["Eloquent models"]
    F --> G
    G --> H[("SQLite")]
    F --> I["JSON resources"]
    I --> A
```

### Repository layout

```text
app/
  Actions/          Account, enrollment, authentication and learning use cases
  Http/
    Controllers/    HTTP orchestration
    Middleware/     Account state, role checks and security headers
    Requests/       Input validation
    Resources/      Student API response contracts
  Models/           Eloquent entities and relationships
  Policies/         Course and lesson authorization
  Queries/          Student read projections
  Support/          Student code sequence, session revocation, YouTube parsing
database/
  factories/        Test data
  migrations/       Schema, constraints, session table and lookup indexes
  seeders/          Initial admin bootstrap
resources/js/
  api/              Shared HTTP client and domain API modules
  components/       Shared UI, forms and layout
  context/          Authentication state
  hooks/            Request freshness and dialog focus
  pages/            Admin, student and shared pages
  router/           Protected and lazy-loaded routes
  utils/            Reusable frontend logic
routes/
  api.php           Bearer-compatible API and protected domain endpoints
  web.php           Browser session endpoints and SPA entry
  console.php       Maintenance commands and scheduled token cleanup
tests/
  Feature/          Backend behavior and API contracts
  Unit/             Backend unit tests
  frontend/         Frontend API and utility tests
  browser/          End-to-end Chromium regression scenarios
  concurrency/      Multi-process SQLite HTTP regression suite
  release/          Disposable database backup/restore verification
docs/               Engineering decisions and release runbook
blueprint/          Original product and design specifications
.github/workflows/  Continuous integration
```

### Data model

```mermaid
erDiagram
    USERS ||--o{ ENROLLMENTS : has
    COURSES ||--o{ ENROLLMENTS : receives
    COURSES ||--o{ LESSONS : contains
    USERS ||--o{ LESSON_PROGRESS : tracks
    LESSONS ||--o{ LESSON_PROGRESS : records
```

Key integrity rules:

- Live phone and email identifiers are unique when non-null. Soft-deleted identifiers can be reused; student codes remain globally unique.
- Student codes are allocated transactionally, rather than by counting existing accounts.
- Each user/course enrollment and user/lesson progress pair is unique.
- Bulk enrollment accepts 1–100 distinct, non-deleted course IDs and is atomic.
- Automatic lesson ordering is serialized; equal explicitly assigned order values are resolved by ID.
- Account versioning invalidates browser sessions when credentials or account eligibility change.

See [P02 data integrity decisions](docs/P02-data-integrity.md) before upgrading an existing database.

## Getting started

### Prerequisites

- Git, PHP 8.4 with PDO SQLite and SQLite3 extensions, and Composer.
- Node.js 22.12+ (within the Node 22 line used by CI) and npm.
- A local development environment, such as Laravel Herd or the built-in PHP server.

### 1. Clone and install

For a fresh local checkout of the current repository default branch:

```bash
git clone https://github.com/AbdullahSoudi/ITeacher.git
cd ITeacher
```

While the integrated portfolio release is under review, switch to its branch to use the implementation described here:

```bash
git switch demo/railway-portfolio
composer install
npm ci
```

### 2. Configure the environment

For a new installation only, copy `.env.example` to `.env`:

```bash
cp .env.example .env
php artisan key:generate
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp` if preferred. Do not overwrite an existing environment file or regenerate an existing application key.

Configure the following values for local HTTP development:

```dotenv
APP_ENV=local
APP_DEBUG=true
APP_URL=http://127.0.0.1:8000

DB_CONNECTION=sqlite
DB_DATABASE=database/database.sqlite
DB_FOREIGN_KEYS=true

SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_HTTP_ONLY=true
SESSION_SECURE_COOKIE=false
SESSION_SAME_SITE=lax
SESSION_DOMAIN=null
SANCTUM_STATEFUL_DOMAINS=127.0.0.1:8000
CACHE_STORE=file

ADMIN_EMAIL=admin@iteacher.test
ADMIN_PASSWORD=
```

Set your own unique admin email and a strong 12–72-byte password in the local `.env` before initial seeding. Do not commit credentials. For another local hostname, update both `APP_URL` and `SANCTUM_STATEFUL_DOMAINS`.

### 3. Initialize the database

Create the SQLite file if it does not exist:

```bash
php -r "file_exists('database/database.sqlite') || touch('database/database.sqlite');"
php artisan migrate
php artisan db:seed
```

If your environment cannot resolve the relative SQLite path, set `DB_DATABASE` to its absolute path. The admin seeder creates an initial account only; it does not reset an existing administrator's credentials.

### 4. Build and run

```bash
npm run build
php artisan serve --host=127.0.0.1 --port=8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) and sign in using the admin account you configured. Create students and courses from the admin interface.

For local development with Vite hot reload, run `php artisan serve --host=127.0.0.1 --port=8000` and `npm run dev` in separate terminals. The optional `composer dev` script starts the app, queue, log viewer and Vite together.

## Authentication and security

The first-party SPA uses Laravel Sanctum cookie-based authentication:

1. Request `GET /sanctum/csrf-cookie`.
2. Submit credentials to `POST /api/auth/session`.
3. Send same-origin cookies and the `X-XSRF-TOKEN` header for state-changing requests.
4. Sign out through `POST /api/auth/session/logout`.

The session identifier is HttpOnly, and the browser does not retain bearer credentials in localStorage. The default inactivity timeout is 120 minutes, with a 12-hour absolute session lifetime. Production deployments must use HTTPS and secure cookies.

Non-browser integrations may explicitly use the original bearer login endpoint; issued tokens expire after 12 hours. Account deactivation, deletion and password resets revoke tokens and invalidate old sessions. Authentication routes share a rate limiter of five attempts per minute per identifier/IP and thirty attempts per minute per IP.

Role middleware and course/lesson policies enforce access on the server. Security headers and blocking dependency audits provide additional safeguards, but do not replace an independent security assessment.

## API overview

Protected endpoints use Sanctum authentication and account-state checks, plus role and resource authorization as applicable.

### Authentication

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/sanctum/csrf-cookie` | Initialize browser CSRF protection |
| POST | `/api/auth/session` | Browser login |
| POST | `/api/auth/session/logout` | Browser logout |
| POST | `/api/auth/login` | Non-browser bearer login |
| POST | `/api/auth/logout` | Revoke the current bearer token |
| GET | `/api/auth/me` | Current authenticated user |

### Admin

| Method | Endpoint |
| --- | --- |
| GET | `/api/admin/dashboard` |
| GET, POST | `/api/admin/students` |
| GET, PUT, DELETE | `/api/admin/students/{student}` |
| POST | `/api/admin/students/{student}/reset-password` |
| GET | `/api/admin/students/{student}/enrollments` |
| POST | `/api/admin/students/{student}/enroll` |
| DELETE | `/api/admin/students/{student}/enroll/{course}` |
| GET, POST | `/api/admin/courses` |
| GET | `/api/admin/courses/options` |
| GET, PUT, DELETE | `/api/admin/courses/{course}` |
| GET | `/api/admin/courses/{course}/students` |
| GET, POST | `/api/admin/courses/{course}/lessons` |
| PUT, DELETE | `/api/admin/lessons/{lesson}` |

Student and course list endpoints paginate at 15 items. The lightweight course-options endpoint paginates at 100 items and omits aggregate counts. The student list supports `?search=`.

### Student

| Method | Endpoint |
| --- | --- |
| GET | `/api/student/courses` |
| GET | `/api/student/courses/{course}` |
| GET | `/api/student/lessons/{lesson}` |
| POST | `/api/student/lessons/{lesson}/complete` |

Run `php artisan route:list` to inspect the actual routes. The implementation and tests take precedence over the original blueprint where later decisions changed the contract.

## Testing and quality gates

```bash
php artisan test
npm test
npm run build
composer audit --locked
npm audit
```

CI checks PHP syntax, application migrations, frontend build, dependency advisories, backend and frontend regressions, multi-process concurrency, Chromium user journeys, and release-mode configuration. Browser and concurrency fixtures use isolated synthetic data and must never be pointed at a real database.

### Verified release-candidate snapshot

The following results are recorded for [commit d66d6c1](https://github.com/AbdullahSoudi/ITeacher/commit/d66d6c184bc0cff5ec23a16132adbffdadb4ace4) in [CI run 47420891696](https://github.com/AbdullahSoudi/ITeacher/actions/runs/47420891696):

| Check | Result |
| --- | --- |
| Backend tests | 59 passed (215 assertions) |
| Frontend tests | 35 passed |
| Chromium browser scenarios | 9 passed |
| Concurrent HTTP requests | 56 processed with expected results and verified database invariants |
| Composer and npm dependency audits | 0 reported advisories / affected packages at run time |
| Production build and configuration/cache checks | Passed |
| Disposable SQLite backup and restore | Passed |

These are observed results from a particular commit, not a permanent security guarantee or a live production benchmark.

## Deployment

Follow the [production readiness runbook](docs/P07-production-readiness.md) before any release. It covers HTTPS, the public document root, backups, migration safety, environment configuration, deployment checks, credential rotation and rollback.

Maintenance commands:

```bash
php artisan iteacher:check-production
php artisan iteacher:rotate-admin
```

The rotation command prompts interactively for credentials and revokes existing admin sessions and tokens. Run it deliberately against the intended environment. Never store real credentials in source control or pass them as shell arguments.

A production deployment is not part of the verified local/CI release candidate.

## Scope and limitations

- Single-teacher MVP; no multi-tenancy, public registration or payments.
- YouTube is the supported video provider. Unlisted links are shareable; this is not DRM.
- No video upload, certificates or notification delivery service.
- SQLite is the tested database engine.
- Real-host HTTPS, real video playback, independent penetration testing, comprehensive accessibility testing and production load testing remain separate acceptance activities.

## Engineering documentation

| Document | Contents |
| --- | --- |
| [Original PRD](blueprint/01_PRD.md) | MVP goals and product scope |
| [Remediation and acceptance record](docs/REMEDIATION-STATUS.md) | Review sequence, CI evidence and release limitations |
| [P02 — Data integrity](docs/P02-data-integrity.md) | Constraints, transactions and migration safety |
| [P03 — Dependency security](docs/P03-dependency-security.md) | Lockfile updates and audit gates |
| [P04 — Backend architecture](docs/P04-backend-architecture.md) | Policies, actions, API resources and query efficiency |
| [P05 — Frontend quality](docs/P05-frontend-quality.md) | Request state, keyboard navigation and lazy loading |
| [P06 — Performance](docs/P06-performance.md) | Lightweight projections and lookup indexes |
| [P07 — Production readiness](docs/P07-production-readiness.md) | Browser session security and operational runbook |

## Author

Developed by [Abdullah Soudi](https://github.com/AbdullahSoudi).
