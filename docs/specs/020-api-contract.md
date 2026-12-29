# 020 - API Contract

NestJS mounts the API at `/api`. The browser sends the HTTP-only session cookie with each request. Resource endpoints use the signed-in owner's ID. JSON payloads use ISO timestamps, string IDs and the enum identifiers from the [domain model](010-domain-model.md). Nest validation errors have a `message` string or array. A missing session returns 401. Missing owned resources generally return 404.

## Auth and users

| Method and path | Behavior |
| --- | --- |
| POST /auth/login | Accepts email and password, regenerates the session and returns id, email, role and timezone. |
| GET /auth/me | Returns the signed-in user's profile. |
| PATCH /auth/profile | Updates timezone and returns the profile. |
| POST /auth/logout | Destroys the session, clears the cookie and returns 204. |
| GET /admin/users, GET /admin/users/:id | Admin-only user list or detail with company/application counts. Detail also includes job-board count. |
| POST /admin/users, PATCH /admin/users/:id | Create with email, password and optional role. Edit email, role or timezone. |
| POST /admin/users/:id/set-password | Sets a new password. |
| POST /admin/users/:id/clear-data | Deletes applications, companies, job boards, resource notes and tag records in a transaction. The user account and calendar events survive. |
| DELETE /admin/users/:id | Deletes the account and its owned records. Self-deletion is forbidden. |

## Companies

`GET /companies` accepts `search` (case-insensitive name), `tag`, `filter=all|star|revisit`, `sort=name|applicationCount|createdAt|star|revisit`, `order=asc|desc`, `page` and `limit`. Defaults are name ascending and 20 per page. The envelope contains `items`, `total`, `page`, `limit` and `totalPages`.

Each item includes identity, website, notes, flags, tags, timestamps, `applicationCount` and `applicationStatuses`. Each summary has an application ID, title, current state, nullable applied date and nullable latest transition timestamp. Apps are ordered by creation time then ID. A single paginated Prisma relation read retrieves the summaries for the page. Count is the length of that same collection. For example, two applications in Applied produce two entries.

| Method and path | Behavior |
| --- | --- |
| POST /companies | Accepts name and optional website, notesMd, star and revisit. Duplicate names per owner return 409. |
| GET /companies/:id | Includes linked applications with their dates, current states, hot, hotDate and nullable matchScore. |
| PATCH /companies/:id, DELETE /companies/:id | Update supplied company fields or delete the company and its dependent applications/visits. |
| GET /companies/:id/visits, POST /companies/:id/visits | Read newest first or append a visit with optional note and status. |

## Applications and transitions

Application POST and PATCH accept an optional boolean `securityClearance`. Omission defaults to false on creation and preserves the value on edit. List, board, detail, create and update responses include the flag.

| Method and path | Behavior |
| --- | --- |
| GET /applications | Same paginated envelope as companies. Supports state, applicationId, companyId, search (company/title), appliedDate and a relational tag filter. Sorts include updatedAt (default descending), company, appliedAt, jobTitle, state, workLocation and hot. Hot uses hot first, then most recent hotDate. |
| GET /applications/board | Returns a column per state with total, hasMore and items ordered by most recently updated. limitPerState defaults to 25 and is bounded to 1–100. |
| POST /applications | Requires companyId and jobTitle. Accepts initialState, appliedAt, posting URL, salaryRange, optional free-text salaryRequirements, Markdown description, workLocation and application flags. Defaults to Interested. |
| GET /applications/:id | List fields plus nullable salaryRequirements, description, Easy Apply, Cover Letter, transition history and older application-event records. |
| PATCH /applications/:id | Updates supplied fields including string-array tags, dates, URL, salary range, salaryRequirements and flags. Null or blank salaryRequirements clears it. Omission preserves it. |
| POST /applications/:id/move | Accepts toState, optional note and transitionedAt. Returns applicationId, fromState, toState and timestamp. Invalid moves return 409. |
| PATCH /applications/:id/transitions/:transitionId | Updates the selected transition date and/or note. |
| POST /applications/:id/reset | Keeps the earliest transition, deletes the remainder, restores currentState and returns counts. |
| DELETE /applications/:id | Permanently deletes the application. |
| POST /applications/clean-hot | Clears stale Hot flags for this user and returns the number cleaned. |

## Calendar and events

`GET /events` returns `{ items }` with optional from, to, companyId, applicationId and type filters. `GET /events/:id` returns the event and available company/application names. `POST /events` requires title and scheduledAt. Create and `PATCH /events/:id` support type, notesMd, confirmed, companyId and applicationId. A requested `createFollowUp` creates another FOLLOWUP event on the supplied `followUpAt` date or seven days later. `DELETE /events/:id` removes one event.

## Analytics

| GET path under /applications/analytics | Result |
| --- | --- |
| /stats | Applied, interviewed and passedOn counts. The first two consult current state and transition history. Passed on counts current Rejected, Ghosted and Declined. |
| /timeline?days=30 | Daily applied-date counts and company names, including empty dates. |
| /sankey | All-time state nodes and indexed, weighted links. START represents entry, including applications without recorded transitions. |
| /swimlane | Applied, dated applications beyond Interested and outside Trash, with transitions in chronological order. |
| /distribution/work-location | Counts by location, including unspecified. |
| /distribution/tags?limit=25 | Most-used application tags and counts. |
| /distribution/hot-interviews | Hot applications in any interview round with company, role and dates. |

## Job boards and resource notes

Both collections support GET list, POST create, and GET/PATCH/DELETE by ID. List responses use `{ items }`. Both support case-insensitive name search and ascending/descending sort by name or updatedAt.

- `/job-boards` accepts name, link, notesMd and optional boolean starred. Create requires name. List, detail, create and update return starred. Omitting starred on update preserves its current value. A star-only PATCH sends `{"starred":true}` or `{"starred":false}`. Sort by `starred` descending for favorites first, then name and ID ascending for ties.
- `/notes` accepts name, optional value and notesMd. Notes are owner-scoped. The clipboard action runs in the browser.
- `GET /interviews` returns `{ items }` for the session owner. Optional case-insensitive title search via `search`, `sort=name|updatedAt` (name means title), `order=asc|desc`. Default is title ascending.
- `POST /interviews` requires a nonblank title. Optional storyMd and notesMd are Markdown strings and tags is an array of nonblank strings. `GET` and `PATCH /interviews/:id` return the same fields as creation, including id and ISO createdAt/updatedAt. PATCH preserves omitted fields. `DELETE /interviews/:id` returns 204. Owner and timestamps are server-managed. Missing and foreign ids return 404. No model calls.

## Contract boundaries

The current avatar export assembles a JSON file from ordinary owner-scoped list endpoints. Admin import/export/reset endpoints, a dedicated dashboard API and separate tag-management endpoints were proposals. UI application tags use tagsList while the API's tag query still consults relational mappings. The declared ageInState sort falls back to updatedAt.

## Resumes

All routes require a session. GET /resumes lists only the owner’s IDs, keys and linked application counts. GET /resumes/:id returns that owner's reviewed text and revision. POST /resumes accepts a key and plain text. PATCH /resumes/:id accepts key, text and the revision read by the editor. Writes return the ID and key. Duplicate keys and stale revisions produce a conflict.

Application create/update accepts an optional resumeId. Null clears it and omission on update preserves it. Application detail includes the ID. PATCH /resumes/:id/applications/:applicationId takes the same reviewed draft and checks the current link. When shared, it creates a uniquely named copy and relinks the current application in one transaction.

### Job Profile and application match

All routes use the session owner. GET /auth/profile/job-profile returns
`{jobProfileMd, revision}`. PATCH requires those two strings only, with 409
for a stale revision. Empty text clears. Application POST and PATCH accept
independent jobDescriptionMd and otherNotesMd strings. Omission preserves
existing values. Job Profile and Other Notes are limited to 20,000 characters each.
Scores and generated notes cannot be set through ordinary writes.

Application list and detail include matchScore (nullable) and matchStale.
Detail also includes otherNotesMd, scoreNotesMd and matchScoredAt.
Only aiuser and admin may POST /applications/:id/score/preview to receive
`{token, inputs: {resume, jobDescriptionMd, otherNotesMd, jobProfileMd}}`.
POST /applications/:id/score confirms this shape. Only same-position substitutions
with █ are accepted (one per UTF-16 code unit). A new preview supersedes the
old token. Success returns matchScore, scoreNotesMd, matchScoredAt and provenance.
See [070](070-application-match-score.md#7-proposed-api-contract) for error cases.
