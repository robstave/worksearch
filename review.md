# WorkSearch code review

From a WorkSearch checkout, enter this prompt in Codex:

```text
$worksearch-review Review this branch against origin/main.
```

Use the requested diff. For a branch review, compare the branch to its merge base with the requested base. Follow changed behavior into its callers and tests as needed. Report issues introduced or exposed by the change.

## Three passes

1. **Bugs** — Trace changed logic through normal use, edge cases and existing callers. Identify the input or state that causes a regression and the observable result.
2. **Security** — Look for injection risks, missing authentication or ownership checks, and personally identifiable information in logs. Explain the affected data or access boundary and a defensive fix. Keep the review to defensive identification and remediation. Exclude exploit development.
3. **Compliance** — Compare the change with the applicable requirements in the [specification guide](docs/specs/000-overview.md), including the [API contract](docs/specs/020-api-contract.md) for request parameters. Check the task plan supplied in the issue, PR or review request when available. Apply design decisions in [AGENTS.md](AGENTS.md) and, for UI changes, the [UI spec](docs/specs/030-ui-spec.md) and [web conventions](apps/web/AGENTS.md). Cite the requirement that a change violates. Treat backlog proposals as requirements only when the task adopts them.

## What to report

Skip generated files under `src/gen/`. Extend that exclusion only to outputs the repository documents as generated, such as the Prisma client described in [deployment and validation](docs/specs/040-deployment.md). Review changes to the schema, migrations and other authored inputs.

Skip an issue CI already enforces. Verify that a configured workflow or PR check actually covers the affected path and exact rule. The deployment guide lists local build, lint and test commands. Their presence alone does not establish CI coverage.

List findings in descending order of impact. Tag each with exactly one pass and report each root cause once. Use **Important** only for behavior breakage, data leaks or policy breaches. Use **Nit** for style and naming. Report other actionable findings without a severity label. Show at most five nits across the whole review and give the number omitted, including zero.

Use one entry per finding, for example:

> **[Bugs] Important** `path:line` — When [condition], [actual outcome] breaks [expected behavior]. [Smallest corrective action].

End with the omitted nit count and any material verification gaps. If all three passes yield no findings, say so.
