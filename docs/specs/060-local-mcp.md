# 060 - Local MCP server

## Desktop and access

Proposed v1. Robert configures his desktop MCP client to launch the installed WorkSearch server by absolute executable path. The client sends MCP messages on stdin and receives them on stdout. Send diagnostics only to stderr and exit on stdin EOF. The process opens no listening port. Requests and results, including company names and job titles, may be processed by the connected client or model even though the server runs locally.

The process separately calls the configured WorkSearch HTTP API (loopback for a local stack, HTTPS for a remote installation). Bind the session cookie to that trusted origin. Tool arguments cannot select a host, credential or owner. Use the existing signed-in user's session: the companies controller applies AuthGuard and takes the owner ID from the session for every role. The adapter permits only the company-list GET for data access. It has no database or admin access.

**Open credential decision.** The app supports email/password login and HTTP-only session cookies. Before implementation, choose how the desktop process securely obtains its own user session, for example through a separate interactive sign-in using the existing login endpoint. Keep credentials out of tool inputs, command lines and checked-in client configuration. A missing or expired session fails the call and requires sign-in. Log only operational metadata such as tool name and outcome. Omit cookies, credentials, arguments, result bodies and upstream error bodies.

## Tool contracts

All tools accept a JSON object with optional integer `page` (one-based, default 1) and `limit` (1–100, default 20). Reject unknown keys, missing required fields, incorrect types, nonpositive pages and invalid limits. Each success returns `{items, total, page, limit, totalPages}`, where `totalPages = ceil(total / limit)`. Empty and out-of-range pages return an empty array and the actual totals.

| Tool | Additional required inputs | Items and order |
| --- | --- | --- |
| `get_companies` | None | Companies `{id, name}`, including companies with zero applications. API name ascending, then ID ascending. |
| `get_applications_by_company` | `companyId`, a nonblank opaque string | Exact ID match. Return application summaries in creation-time then ID ascending order, including undated applications. Unknown, unowned and empty companies all yield zero matches. |
| `get_applications_by_date_range` | `from`, `to` | Each matching application summary plus `company: {id, name}`. Order by company as above, then by application as above. |
| `get_report` | `from`, `to` | Group the same ordered date-range rows by company ID as `{id, name, applications: [summary, ...]}`. Omit empty groups. Paginate **application rows before grouping**: totals count applications and a company may continue on the next page. |

A summary contains exactly `{id, jobTitle, appliedAt, currentState}`. IDs and titles are strings. Return the API's UTC ISO timestamp or null for `appliedAt`. Return the stored AppState identifier, including terminal states. Two roles at the same company remain two applications even if they share a title and state.

**V1 date and status assumptions.** Both range tools require real calendar dates in exact `YYYY-MM-DD` form with `from <= to`. Compare the editable application `appliedAt` instant against midnight UTC on `from` (inclusive) and midnight UTC after `to` (exclusive). Null never matches. UTC follows the timeline's ISO day keys and works independently of desktop, API and profile time zones. Status means `currentState` at read time, including moves after the range ends. Transitions, creation dates and last-update times do not determine membership.

## Existing API mapping

Read `GET /api/companies?sort=name&order=asc&page=…&limit=…`. Its owner-scoped `applicationStatuses` already carry the four summary fields in creation-time/ID order. For the company list, project one upstream page. For other tools, traverse the necessary upstream pages, project the allowed fields, filter, then compute result pagination. Do not treat one upstream page as a complete report. The application list supports a single `appliedDate` using server-local day boundaries. It has no date-range parameter. See the [API contract](020-api-contract.md), [domain model](010-domain-model.md) and [company list query](../../apps/api/src/companies/companies.service.ts).

Pagination is deterministic for unchanged records. Concurrent edits can shift offset pages. A failed upstream read returns a sanitized tool error (authentication required, access denied or upstream unavailable as applicable), never a partial success. Invalid inputs return a validation error before any API call.

## Acceptance tests

- Launch from a desktop client, initialize, list exactly the four tools, call each and close stdin. Verify clean exit, protocol-only stdout and redacted stderr on success and failure.
- With two owners, including an admin, verify every tool sees only its session's data. Another owner's company ID and a nonexistent ID give identical empty results. Reject owner overrides. Expire the session midway through a report and expect an authentication error without rows.
- Query one UTC day with records at midnight, its final millisecond, the next midnight and null. Only the first two match both range tools, including with a non-UTC profile and server. Move one to OFFER the following day: its report entry now shows OFFER.
- Include an empty company and tied creation timestamps. Cross upstream and tool page boundaries, including within one report group. Check ID tie order, counts, empty pages and identical application IDs when flattening the report and date-range pages for stable data.
- Reject a blank company ID, impossible date, timestamp, reversed range, string page and limit 101. Inspect successful responses for exactly the declared fields and verify that tool calls issue only authenticated GETs.
