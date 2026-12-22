---
name: worksearch-lint
description: Check and report WorkSearch API and web ESLint findings and fix straightforward issues when the user explicitly requests a lint check, lint maintenance, or cleanup. Not for automatic full-repository lint sweeps on ordinary feature work.
---

# WorkSearch lint maintenance

Run this skill only on explicit request (for example, “Run worksearch-lint” or “Check lint and fix the easy issues”). Routine feature work follows the lightweight lint guidance in [AGENTS.md](../../../AGENTS.md); it does not invoke this skill automatically.

## Scope and safety

- Read the applicable AGENTS.md files and relevant specifications. Check the working tree; preserve unrelated user changes. Use the requested branch/files/app, or both API and web if the user requests a general lint pass.
- Start read-only. If the request is report-only, stop after the findings and verification report, with no edits. Otherwise, fix straightforward, clearly behavior-preserving findings within the requested scope, without needing approval for each one.
- Do not change behavior, API contracts, session/ownership checks, security boundaries, state transitions, stored data, generated sources, or migrations just to clear diagnostics. Do not disable rules, alter severity, add broad ignores or suppressions, substitute `any`/unchecked casts for valid types, or fabricate data just to eliminate warnings. Report any larger refactor, ambiguous fix, or actual behavioral defect separately for a follow-up decision.
- In an ordinary non-lint task, only address relevant issues in the files already being changed. Never use this skill to silently include unrelated cleanup in a feature PR.

## Check and establish the baseline

Run the repository's installed ESLint with its existing configs. From each app directory, use the appropriate **non-mutating** check:

```sh
# apps/api
npx --no-install eslint "{src,apps,libs,test}/**/*.ts" --format json

# apps/web
npx --no-install eslint . --format json
```

Use explicit paths instead of full globs for a targeted request. Check exit codes and the complete diagnostics; an ESLint failure caused by missing dependencies or a config/parser error is not proof of zero lint errors. If needed, prepare dependencies and the Prisma client following repository setup and report any blocked checks. Keep generated output and ephemeral lint reports out of commits.

Record total errors/warnings, the top rule categories, and relevant files/lines. Distinguish issues introduced by the current changes from pre-existing issues if a safe baseline can be checked without disrupting the user's work.

## Fix easy issues

Examples: formatter corrections, genuinely unused imports or variables, clearly unnecessary assertions, and obvious typed replacements for unsafe access when the real type and runtime semantics are known. Do not automatically remove expressions with side effects or change promise/error handling solely to satisfy a rule.

Apply targeted ESLint autofixes only to the intended files after reading diagnostics; inspect the diff. The API's `npm run lint` invokes `--fix` across the app and should not be used as a read-only check or on an unrelated working tree. Do not apply whole-project autofixes unless the user asked for that scope. Make any necessary small manual fixes; if a change is not obviously behavior-preserving, leave it as a finding rather than guess.

## Verify

Re-run the same lint checks after fixes and inspect the diff. Run the affected app build/type checks and relevant tests for nontrivial code changes. Use a disposable test database for API e2e tests and synthetic fixtures; no live model calls or private data. If a check is unavailable, state why and what is unverified. Do not claim the whole project is clean based only on a targeted check.

## Report

Return a compact summary:

- Scope checked; before/after errors and warnings (per app).
- Straightforward fixes applied, if any, grouped by rule or category.
- Remaining findings: rule, file/line, why a safe automatic fix was not made, and recommended next step. Group repeated findings rather than flooding the report.
- Checks passed, failures and verification gaps.

Do not commit, push, open a PR or merge unless requested or already part of the current authorized task. Do not create a recurring lint job. This is a manually invoked maintenance skill.
