# WorkSearch Code Review Rules

Review the requested change from a WorkSearch checkout. Use the supplied issue, pull request, commit range or staged diff as the task scope. For a branch review, compare the branch to the merge base of the requested base branch, normally `origin/main`. Do not limit the review to changed lines when the change affects callers, database records, API consumers or UI workflows.

Report defects introduced or exposed by the change. Do not report unrelated pre-existing issues unless the change makes them part of the new behavior. Apply corrections only when the reviewer was explicitly asked to implement them.

## Review passes

### 1. Bugs

Trace the changed behavior through its normal path, edge cases and existing callers. For each finding, identify the condition that triggers the problem and the observable result.

Pay particular attention to WorkSearch boundaries:

- NestJS DTO and validation behavior, controller/service mismatches and Prisma query behavior.
- Owner scoping and the separation between ordinary users, `aiuser` users and administrators.
- Application state transitions, transition history, dates and analytics derived from current state or history.
- Pagination, sorting and filtering consistency between API responses and the React UI.
- Session-cookie authentication, mutation responses and frontend error handling.
- Time-zone and date-only behavior in calendar, events, Hot applications and activity charts.
- Schema and migration compatibility with existing PostgreSQL data.
- Loading, empty, failure and destructive-action states in affected UI workflows.

### 2. Security and data boundaries

Look for missing authentication, authorization or owner filters; cross-user data access; admin-only operations exposed to regular users; unsafe file or URL handling; injection risks; and sensitive data in logs or responses. Explain the affected access or data boundary and the smallest defensive correction.

Keep the review to defensive identification and remediation. Do not develop exploits. Also check that cascades, admin clear-data operations and bulk mutations cannot unintentionally affect another user's records or the signed-in administrator's account.

### 3. Requirements and consistency

Compare the change with the applicable requirements in the [specification guide](docs/specs/000-overview.md):

- [Domain model](docs/specs/010-domain-model.md) for ownership, fields and application lifecycle.
- [API contract](docs/specs/020-api-contract.md) for endpoints, request parameters and response behavior.
- [UI specification](docs/specs/030-ui-spec.md) for routes, controls and workflow expectations.
- [Deployment and validation](docs/specs/040-deployment.md) for supported checks and runtime behavior.
- [Backlog](docs/specs/050-future-features.md) only for features explicitly adopted by the task.

Also apply [repository guidance](AGENTS.md). For web changes, apply [web conventions](apps/web/AGENTS.md): use shared UI primitives and semantic theme tokens, toasts for action feedback, `ConfirmDialog` for destructive actions, and `Skeleton`/`EmptyState` for their intended states.

When a task description conflicts with a checked-in requirement or the existing implementation, identify the conflict instead of silently choosing one.

## Review scope

Review authored schema and migration files. Do not review generated dependency, build or Prisma client output unless the diff directly changes the project's generation source or checks generated output into source control.

Do not report an issue merely because a local command could detect it if a configured CI workflow or PR check demonstrably covers the exact path and rule. The presence of a script does not establish CI coverage.

Use focused validation for the changed surface. Appropriate repository commands include:

```sh
# apps/api (use the read-only lint form so review does not rewrite files)
npm run build
npx eslint "{src,apps,libs,test}/**/*.ts"
npm test -- --runInBand
npm run test:e2e -- --runInBand

# apps/web
npm run build
npm run lint
npm run test:ui
```

API e2e tests require a reachable test database and generated Prisma client. Web UI tests require the local seeded web and API plus Playwright Chromium. State any validation not run and why it matters.

## Findings

List actionable findings in descending order of impact. Tag each finding with exactly one pass and report a root cause once. Use **Important** only for behavior breakage, data loss, data exposure or an authorization violation. Use **Nit** for style and naming; include no more than five and report the number omitted.

Use one entry per finding with a concrete file and line:

> **[Bugs] Important** [apps/api/src/example/example.service.ts:42](apps/api/src/example/example.service.ts#L42) - When [condition], [actual outcome] breaks [expected behavior]. [Smallest corrective action].

End with the omitted nit count and any material verification gaps. If all three passes produce no findings, say so explicitly and mention the remaining risk from checks that could not be run.
