# Public portfolio demo

This branch is a separate, read-only full-stack showcase of ITeacher. It uses the real React UI, Laravel HTTP API, Sanctum sessions and SQLite with fictional fixtures. The visitor selects a teacher or student account without a password. The server rejects all domain mutations and normal password/bearer login in demo mode. Forms can be explored, but saving and changing progress are intentionally blocked. Demo access is disabled by default in the normal app.

The Docker image builds assets and production Composer dependencies. Only Apache's public document root is served. The entrypoint requires a Railway-generated domain, uses a dedicated ephemeral SQLite file, generates an application key if none is configured, seeds only synthetic records, checks configuration, and starts Apache on port 8080. No volume, external database, real user data, or paid add-on is required. Restarts/redeploys may invalidate demo sessions. Sample YouTube links are public educational examples, not original course recordings.

Recommended Railway service: single instance, serverless/sleep enabled, port 8080 and /up healthcheck. Keep spending within the free plan or explicitly approved budget. Inspect actual HTTPS, cookies, API authorization and browser navigation before publishing the demo URL. Do not connect a real database or use the demo Dockerfile for live student data.

## Portfolio polish

The demo uses a dedicated bilingual role picker, clear read-only indicators and disabled save/confirmation controls. Teacher dashboard displays all five API metrics. Public screenshots are captured from the running application, never mocked. CI's normal application mode retains full write functionality.

## Live entry point

[Open ITeacher](https://iteacher-demo-demo.up.railway.app/). Select the teacher or student role. The service may sleep to conserve resources. The hosted runtime is pinned to a reviewed commit; later documentation commits do not automatically redeploy it.
