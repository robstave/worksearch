# Application report export

**Proposed for review.** Add one download that gives an analyst all of the signed-in user's applications and enough context to interpret them independently of WorkSearch. Make repeated snapshots comparable by application ID. Keep analysis, imports, schema changes, scheduled uploads and score generation outside this change.

## 1. Define the two-file contract

Download `worksearch-applications-<UTC timestamp>.zip` with exactly two files at its root. Use a filesystem-safe timestamp. Capture one export instant and one schema version for both files.

**applications.csv** contains one row per stored application, including Interested and Trash, regardless of pagination, date range or active filters. Order by creation time then ID ascending. Preserve separate applications even if they share a job URL. Emit a header alone for an empty account.

| CSV fields in proposed order | Source and meaning |
| --- | --- |
| `schemaVersion`, `exportedAt` | Start at version 1. The timestamp records when this snapshot was taken. |
| `applicationId`, `companyId`, `companyName`, `jobTitle`, `jobReqUrl` | Stable record identifiers, current labels and job link. Retain only HTTP(S) links and remove credentials, query and fragment before sharing. Document the loss of query-based requisition IDs. |
| `workLocation`, `salaryRange`, `tagsJson` | Stored work arrangement, salary text and `tagsList` as a JSON string array. |
| `easyApply`, `coverLetter`, `hot`, `hotDate`, `shady`, `longShot` | Saved flags and hot timestamp. Never run hot cleanup during export. |
| `currentState`, `createdAt`, `appliedAt`, `updatedAt` | Stored state, entry time, editable application date and last record update. Preserve missing application dates. |
| `resumeId`, `resumeKey` | Currently selected resume ID and display key. Historical runs identify their own resume. |
| `matchScore`, `matchScoredAt`, `matchStale` | Last saved integer, score time and freshness from the existing match logic. Leave all three blank for an unscored application. Preserve zero. |
| `transitionsJson` | All transitions with id, fromState, toState and transitionedAt. Allow a null initial state. |
| `eventsJson` | Merge linked Event and ApplicationEvent records with source, id, type, at and confirmed. Map scheduledAt to at for Event. Use null for unavailable confirmation. Exclude company-only events. |
| `scoreRunsJson` | Every saved run with id, scoredAt, score, provider, model, rubricVersion, rubricHash, resumeId, resumeRevision and profileRevision. |

Sort each history by its own timestamp ascending, then source where applicable and ID. Preserve repeated states and tied timestamps. Use compact JSON arrays with `[]` for no entries and JSON null for missing nested values. Store timestamps in ISO 8601 UTC with milliseconds, booleans as lowercase true/false and missing scalars as blank. Keep IDs as text. Use UTF-8, comma delimiters, CRLF records and standard double-quote escaping. Neutralize spreadsheet formula prefixes in user-controlled scalar text, including leading whitespace or control characters, with a documented apostrophe escape. Test literal apostrophes and JSON round trips.

**README.md** accompanies every snapshot. Generate the ordered dictionary from the same field definitions as the serializer. Include version, UTC export time, application count, scope, enum meanings, nested keys, escaping and null rules. Show a synthetic unscored application and a scored one with a later transition. Demonstrate parsing CSV before decoding history cells.

- Describe all Prisma states using the product labels and definitions. Cover INTERESTED, APPLIED, SCREENING, INTERVIEW, INTERVIEW_2, INTERVIEW_3, OFFER, ACCEPTED, DECLINED, REJECTED, GHOSTED and TRASH. Distinguish an employer rejection from a candidate decline and recorded ghosting from ordinary silence.
- Explain that createdAt records entry into WorkSearch. Original listing date, source board and repost status have no dedicated application fields. Repeated titles or links are clues only. Scheduled events do not prove attendance or a response.
- Explain the [evolving scoring feature](../specs/070-application-match-score.md) in plain language inside the file. An authorized user requests a Gemini comparison of the resume and job description with optional notes and profile context. The 0–100 number measures evidence of fit. It cannot predict the chance of an interview. Explain rescores, stale inputs and rubric changes. Compare like rubric versions and use runs dated before an outcome when studying it. Never substitute the current score for missing historical data.

## 2. Implement a read-only API path

1. In `apps/api/src/applications`, register a report service and add `GET /api/applications/export/report` to the guarded controller. Use only `req.session.userId`, including for admins. Follow existing score visibility rules. Require no provider configuration or MCP token.
2. Read a consistent PostgreSQL snapshot via Prisma repeatable read. Use an explicit select, owner-scoped application and related ownership checks, and deterministic keyset batches. Fetch histories by owned IDs per batch to avoid per-row queries. Reuse `fingerprint()` from `match.service.ts` and the list's profile revision logic. Keep comparison inputs internal.
3. Serialize through an allowlist. Exclude descriptions, all notes, event titles, actor and owner identifiers, resume and profile text, score explanations, prompts, run inputs, secrets and match fingerprints. Avoid logging report contents. Never call the scoring provider or mutate data.
4. Stream CSV records into a ZIP writer with backpressure. Use a private temporary archive so failed generation cannot send a partial success. Finish generation before returning a Nest StreamableFile with attachment headers, `application/zip` and `Cache-Control: private, no-store`. Clean up on success, failure and disconnect. Verify dependency and lockfile changes and test transaction duration on a large fixture.

## 3. Expose the download

Add **Download application report** to the Applications List header in `apps/web/src/pages/ListPage.tsx`. Explain that it includes all applications, even hidden rows, and that names, tags, links and resume keys may identify the user. Use a session-authenticated binary helper in `apps/web/src/api.ts`. Disable repeat clicks, surface failures, save the ZIP and release the object URL after use. Verify iPad Safari download and extraction in Files.

Keep the avatar's existing **Export Data** JSON action in `Layout.tsx` unchanged. The [MCP report](../specs/060-local-mcp.md) groups paginated date-range summaries and cannot supply complete histories. Leave it intact.

## 4. Verify before merging implementation

- Test unauthenticated requests, two owners including an admin, mismatched linked ownership and role changes. Seed sensitive sentinel strings and verify their absence from both extracted files.
- Assert exactly two root entries, dictionary/header parity, enum coverage, counts across batch boundaries, empty accounts, null dates, UTC day boundaries, duplicate roles, tied histories and all states. Verify a filtered list still downloads every owned application once.
- Round-trip commas, quotes, Unicode, line breaks, formula prefixes, large JSON cells, missing resumes, zero and 100, stale scores, multiple rubric versions and no history. Confirm no database writes or external calls.
- Exercise failed downloads, temporary-file cleanup, desktop and tablet layout, and existing JSON export. Run API Jest tests and both builds, plus targeted read-only lint. Update the API and UI specs, export backlog and AGENTS.md to distinguish this report from import or backup functionality.
