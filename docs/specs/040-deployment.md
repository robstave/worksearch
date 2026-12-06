# 040 - Deployment and validation

## Local development

Copy the root `.env.example` to `.env` and set the database credentials, session secret, frontend origin and API base for the machine running the app. The checked-in Compose stack starts PostgreSQL 16 (5432), NestJS (3000) and Vite (5173). The browser's `VITE_API_BASE` must include `/api`. CORS allows the configured frontend origin and credentials.

```sh
docker compose up -d
docker compose exec api npm run db:seed
```

Compose installs dependencies, generates the Prisma client and runs `prisma db push` on API startup. The seed provides development accounts and sample data. PostgreSQL data lives in the named pgdata volume. For databases managed with Prisma migrations, apply the checked-in migrations with `npx prisma migrate deploy` and regenerate the client for the release. The job-board migration adds one non-null boolean with a false default.

## Checks

Run `npm run build` and `npm run lint` in each app. The API lint script applies fixes. Use `npx eslint "{src,apps,libs,test}/**/*.ts"` for a read-only check. From `apps/api`, run `npm test -- --runInBand` and `npm run test:e2e -- --runInBand` with a reachable test database and generated client.

With the local seeded web and API running, execute `npx playwright install chromium` and `npm run test:ui` from `apps/web`. The browser suite signs in through the web form, creates a temporary test account through the admin API and removes that account and its fixtures afterward. It uses the local URLs and seeded administrator by default. Other test instances can supply `WORKSEARCH_WEB_URL`, `WORKSEARCH_API_URL`, `WORKSEARCH_TEST_ADMIN_EMAIL` and `WORKSEARCH_TEST_ADMIN_PASSWORD`. An installed Chromium binary can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.
