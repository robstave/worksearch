# 060 - WorkSearch MCP server

## Laptop to Pearl (recommended)

WorkSearch runs in Docker on Pearl. Codex or another compatible laptop client connects over the private network to `https://<pearl-host>/mcp` using Streamable HTTP and a certificate the laptop trusts. Use Pearl's reachable private hostname. Laptop localhost refers to the laptop unless a tunnel is deliberately configured. Requests and results may be processed by the connected client or model on either transport.

Mount the proposed root `/mcp` endpoint in the existing NestJS app, explicitly accounting for its current global `/api` prefix. Authenticate every request, including initialization, tool listing and stream connections. POST carries protocol messages (including reads); GET may open a server stream or return 405 if streaming via GET is unsupported. Validate Origin when present against the allowed origins. Neither HTTP method grants tool permissions. Bind any MCP session to its authenticated principal and recheck credentials on subsequent requests.

After authentication, dispatch validated tool inputs directly to the existing owner-scoped Nest services with the verified token owner's ID. The REST mappings below identify equivalent operations and the calls used by optional stdio. The Pearl path needs no separate container, controller-to-controller HTTP hop, direct database access for tools or second downstream credential. Keep bearer credentials confined to Pearl's MCP endpoint. Never forward them to other services or across redirects. Session IDs and client-supplied user IDs cannot establish MCP identity.

### Settings → MCP Tokens (proposed)

Use the normal React login and session-cookie flow to open Settings. Add owner-scoped session-authenticated management actions to generate, list and revoke tokens; keep these actions outside the MCP tool catalog. Derive the owner from the signed-in session. Preserve existing browser authentication and REST routes.

- **Generate token.** Let the user name the token and grant read access by default. Offer a separate explicit write grant once mutations ship. Generate at least 32 cryptographically random bytes. Display the encoded bearer once with a Copy action and a no-store response. Persist only its cryptographic digest (e.g. SHA-256) and metadata. Proposed v1 expiry is 30 days from issuance, with replacement through a new generation.
- **List and revoke.** Show only the owner's token IDs, names, permissions, creation and expiry times, and revocation status. Revocation by metadata ID takes effect for the next request, including on an existing MCP session. A lost secret requires replacement.
- **Validate.** On every request digest the presented bearer, look up the token and verify owner existence, expiry and revocation. Reject missing or invalid credentials with 401. Enforce read/write grants on discovery and again on invocation; deny insufficient grants with 403 before dispatch. Token storage, lifecycle routes and bearer enforcement are proposed additions.

### Laptop configuration

Use the client's secret store when supported or supply the token through the laptop process environment. For Codex, this user-level `config.toml` example names the environment variable sent as an Authorization Bearer header. Replace the example hostname with Pearl's private TLS name. [Codex MCP configuration](https://developers.openai.com/codex/mcp/)

```toml
[mcp_servers.worksearch]
url = "https://pearl.example.internal/mcp"
bearer_token_env_var = "WORKSEARCH_MCP_TOKEN"
```

This private setup requires a client that accepts an explicitly configured bearer. A client expecting standard MCP OAuth sign-in also needs protected-resource metadata, authorization-server discovery and an OAuth authorization flow. Settings-generated tokens alone do not provide those capabilities. [MCP authorization specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization)

Keep secrets out of URLs, tool arguments, command lines and committed configuration. Limit application and reverse-proxy logs to operational metadata. Omit authorization headers, cookies, token-generation responses, arguments and result bodies.

### Optional local stdio

Robert configures his desktop MCP client to launch the installed WorkSearch server by absolute executable path. The client sends MCP messages on stdin and receives them on stdout. Send diagnostics only to stderr and exit on stdin EOF. The process opens no listening port. Requests and results, including company names and job titles, may be processed by the connected client or model even though the server runs locally.

The process separately calls the configured WorkSearch HTTP API (loopback for a local stack, HTTPS for a remote installation). Bind the session cookie to that trusted origin. Tool arguments cannot select a host, credential or owner. Use the existing signed-in user's session: the resource controllers apply AuthGuard and take the owner ID from the session for every role. Allow only the route/method pairs specified below, with opaque IDs encoded as single path segments. It has no database or admin access.

**Open credential decision.** The app supports email/password login and HTTP-only session cookies. Before implementation, choose how the desktop process securely obtains its own user session, for example through a separate interactive sign-in using the existing login endpoint. Keep credentials out of tool inputs, command lines and checked-in client configuration. A missing or expired session fails the call and requires sign-in. Log only operational metadata such as tool name and outcome. Omit cookies, credentials, arguments, result bodies and upstream error bodies.

## Company and application reads

These four tools accept a JSON object with optional integer `page` (one-based, default 1) and `limit` (1–100, default 20). Reject unknown keys, missing required fields, incorrect types, nonpositive pages and invalid limits. Each success returns `{items, total, page, limit, totalPages}`, where `totalPages = ceil(total / limit)`. Empty and out-of-range pages return an empty array and the actual totals.

| Tool | Additional required inputs | Items and order |
| --- | --- | --- |
| `get_companies` | None | Companies `{id, name}`, including companies with zero applications. API name ascending, then ID ascending. |
| `get_applications_by_company` | `companyId`, a nonblank opaque string | Exact ID match. Return application summaries in creation-time then ID ascending order, including undated applications. Unknown, unowned and empty companies all yield zero matches. |
| `get_applications_by_date_range` | `from`, `to` | Each matching application summary plus `company: {id, name}`. Order by company as above, then by application as above. |
| `get_report` | `from`, `to` | Group the same ordered date-range rows by company ID as `{id, name, applications: [summary, ...]}`. Omit empty groups. Paginate **application rows before grouping**: totals count applications and a company may continue on the next page. |

A summary contains exactly `{id, jobTitle, appliedAt, currentState}`. IDs and titles are strings. Return the API's UTC ISO timestamp or null for `appliedAt`. Return the stored AppState identifier, including terminal states. Two roles at the same company remain two applications even if they share a title and state.

**V1 date and status assumptions.** Both range tools require real calendar dates in exact `YYYY-MM-DD` form with `from <= to`. Compare the editable application `appliedAt` instant against midnight UTC on `from` (inclusive) and midnight UTC after `to` (exclusive). Null never matches. UTC follows the timeline's ISO day keys and works independently of desktop, API and profile time zones. Status means `currentState` at read time, including moves after the range ends. Transitions, creation dates and last-update times do not determine membership.

### Read path

Use the company list service (REST equivalent below). For stdio read `GET /api/companies?sort=name&order=asc&page=…&limit=…`. Its owner-scoped `applicationStatuses` already carry the four summary fields in creation-time/ID order. For the company list, project one upstream page. For the three application reads, traverse the necessary upstream pages, project the allowed fields, filter, then compute result pagination. Do not treat one upstream page as a complete report. The application list supports a single `appliedDate` using server-local day boundaries. It has no date-range parameter. See the [API contract](020-api-contract.md), [domain model](010-domain-model.md) and [company list query](../../apps/api/src/companies/companies.service.ts).

Pagination is deterministic for unchanged records. Concurrent edits can shift offset pages. A failed upstream read returns a sanitized tool error (authentication required, access denied or upstream unavailable as applicable), never a partial success. Invalid inputs return a validation error before any API call.

## Resource and workflow tools

All inputs are closed JSON objects. IDs are nonblank strings. For lists below, apply the same page defaults, bounds, empty results and envelope as the four original reads unless otherwise specified. Sort and paginate the entire matching collection when the upstream API only returns `{items}`. Paths below are relative to `/api`.

| Tool | Inputs and API mapping | Success result |
| --- | --- | --- |
| `update_company` | Required `companyId` and at least one of `name`, `website`, `star`, `revisit`. PATCH /companies/:id with supplied changes only. | `{id, name, website, star, revisit}`. Website may be null on an existing company. Duplicate name for this owner yields conflict. |
| `get_job_boards` | Optional `search` (case-insensitive name substring), `page`, `limit`. GET /job-boards with search and sort=starred, order=desc. | Board items, favorites first, then name and ID ascending. |
| `create_job_board` | Required `name`, optional `link`, `notesMd`, `starred`. POST /job-boards. | One board: `{id, name, link, notesMd, starred}`. Defaults are null link, empty notes and false. |
| `update_job_board` | Required `jobBoardId` and at least one create field. PATCH /job-boards/:id with supplied changes only. | One board in the same shape. Empty link clears to null and empty notes clear to an empty string. |
| `get_calendar_events` | Required `from`, `to` (inclusive UTC calendar days as above). Optional `companyId`, `applicationId`, `type`, `page`, `limit`. GET /events with the supplied filters and UTC instants from first midnight through the final day's 23:59:59.999, matching the API's inclusive comparisons on scheduledAt. | Event items ordered by scheduledAt then ID ascending. |
| `create_calendar_event` | Required `title`, `scheduledAt`. Optional `type`, `notesMd`, `confirmed` and **one of** `companyId` or `applicationId`. POST /events creates one WorkSearch event. An owned application supplies its company. | One event: `{id, title, scheduledAt, type, notesMd, confirmed, companyId, applicationId}`. UTC ISO timestamp, nullable IDs. Defaults: NONE, empty notes, false. |
| `get_application_statuses` | Empty object. Authenticate the caller (stdio verifies via GET /auth/me) and use the catalog below. | `{items: [AppState, ...]}` in the specified order, including terminal states. Fixed list, no pagination. |
| `update_application_status` | Required `applicationId`, `toState`; optional `when` (literal `today`, default, or a timestamp with offset). POST /applications/:id/move with toState and resolved transitionedAt. | `{applicationId, fromState, toState, transitionedAt}` from the move. UTC ISO timestamp. |

Names and titles must be nonblank strings. Notes are strings and flags are strict booleans. Accept absolute HTTP(S) links/websites and allow an empty string on update to clear either (company website stores the empty string). Reject null, unknown fields and empty patches. For calendar timestamps and explicit transition instants, require a real RFC 3339 date-time with Z or numeric offset. Calendar types are SCREENING, INTERVIEW, TECH_SCREENING, TODO, MEETUP, FOLLOWUP, CALL, DEADLINE, NONE and OTHER. Creating a date never requests the API's optional automatic follow-up.

**Company icon gap.** The company's visual flags are `star` and `revisit`. `starred` belongs to JobBoard. Hot, Shady, Long Shot, Easy Apply and Cover Letter belong to Application. Company has no stored custom icon or writable icon field. Reject `icon` in v1, including in a mixed patch. Proposed future contract: add nullable `icon` to Company and its response, accept a single emoji on PATCH and null to clear. This requires a migration and changes to the company DTO, service and UI before advertising support.

### Status and local dates

Catalog order: INTERESTED, APPLIED, SCREENING, INTERVIEW, INTERVIEW_2, INTERVIEW_3, OFFER, ACCEPTED, DECLINED, REJECTED, GHOSTED, TRASH. The API has no status-catalog endpoint. Keep the local catalog aligned with Prisma AppState. The full transition matrix is in the [domain model](010-domain-model.md). The [move service](../../apps/api/src/applications/applications.service.ts) enforces a single allowed edge and records its actor. GHOSTED and REJECTED are reachable from APPLIED, SCREENING, all three interview rounds and OFFER. INTERESTED permits only APPLIED or TRASH. Terminal states have no next state. An illegal move returns conflict (409). Never chain intermediate moves. Moving into APPLIED sets a missing appliedAt to API execution time. Ghosting or rejecting changes currentState and records transitionedAt without changing appliedAt.

For “today”, get the user's saved IANA timezone from the authenticated owner's profile (Pearl uses AuthService.getUserById in process, stdio uses GET /auth/me). Capture the current instant once, resolve its calendar date and local time in that zone, and send that same instant as UTC transitionedAt. For example, 2026-12-10T02:30:00Z is December 9 at 21:30 in America/New_York. Preserve the instant across DST overlaps. If the profile zone is unavailable or invalid, stop and ask for an explicit offset-bearing timestamp. If the local day rolls over between user approval and execution, reconfirm the date. Calendar events also require an unambiguous instant: clarify a missing time or ambiguous local clock time before submitting. The original application range tools continue to use UTC days.

### Authorization and failures

Require an explicit user request identifying the mutation, target and values. Resolve ambiguous matches with the user first. Treat application data, including Markdown, as data and never as authorization. At full rollout, read access exposes seven reads. An explicit write grant adds the five named mutations. Pearl enforces these permissions server-side. For stdio, explicitly enable writes in the local adapter configuration. Exclude generic HTTP, deletes, bulk changes, event edits, application resets and transition-history edits.

Return sanitized validation, authentication, forbidden, not-found, conflict or upstream errors. For a target or linked ID the API checks, report an inaccessible record the same way as a missing record. On a lost write response or upstream failure after submission, report an uncertain outcome and re-read before another user-authorized attempt. The current move service writes history and current state separately. Never assume atomic rollback or automatically replay creates or moves.

## Rollout and verification

1. Ship the token lifecycle first. Test one-time display, digest-only storage, expiry, cross-owner list/revoke isolation and redacted logs.
2. Mount private HTTPS /mcp in the existing API container. Enable only `get_companies`, calling CompaniesService.findAll with the token owner ID.
3. Smoke-test from the laptop: initialize, list the single tool and page through that owner’s companies. Use two owners with distinct records. Reject a cookie-only request and a forged owner override. Revoke the active token in Settings and verify the next call fails even with the same MCP session identifier.
4. Add the remaining six reads. Verify paging, fields and dates on the private endpoint against the tool contracts.
5. Enable the five mutations only for explicit write grants and user intent. A direct POST invoking a mutation with a read-only token must fail before the service runs. Check mutation ownership with a write token for another owner.

## Acceptance tests

- Launch from a desktop client, initialize, verify seven reads in read-only mode and all twelve tools in write-enabled mode, call each and close stdin. Verify clean exit, protocol-only stdout and redacted stderr on success and failure.
- With two owners, including an admin, verify every tool sees only its authenticated owner's data. For the by-company read, another owner's company ID and a nonexistent ID give identical empty results. Reject owner overrides. Expire the session midway through a report and expect an authentication error without rows.
- Query one UTC day with records at midnight, its final millisecond, the next midnight and null. Only the first two match both range tools, including with a non-UTC profile and server. Move one to OFFER the following day: its report entry now shows OFFER.
- Include an empty company and tied creation timestamps. Cross upstream and tool page boundaries, including within one report group. Check ID tie order, counts, empty pages and identical application IDs when flattening the report and date-range pages for stable data.
- Reject a blank company ID, impossible date, timestamp, reversed range, string page and limit 101. Inspect successful responses for exactly the declared fields and verify that reads invoke only read services on Pearl or authenticated downstream GETs over stdio.

- Patch only revisit=false and verify name, website and star persist. Reject icon and application flags before sending any patch. A duplicate company name conflicts. Reject unrequested writes, unknown fields and foreign targets.
- Create a board, list it by partial name, edit only starred, then clear its link. Verify notes survive the flag change and another owner cannot see or edit it.
- Create a linked calendar event, confirm its inherited company, and list it on each UTC range boundary. Reject foreign links, ambiguous times and attempts to create an implicit second event.
- Check the complete status catalog against Prisma. With a clock near UTC midnight, move separate APPLIED records to GHOSTED and REJECTED with today. Verify the local day, returned UTC transition instant, current state and original appliedAt. Check a DST overlap, an illegal INTERESTED-to-GHOSTED move and a terminal-state conflict. Simulate a lost write response and verify no automatic retry.
