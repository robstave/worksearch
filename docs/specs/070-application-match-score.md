# 070 - Gemini application match score

**Status: Draft for review; not implemented.** This feature is the first slice of [#19, LLM grading](https://github.com/robstave/worksearch/issues/19), building on the existing resume editor and linking from #20. Review this specification and the [draft scoring rubric](./070-application-match-rubric.md) before implementing.

## 1. Goal

Compare the particular resume used for an application against its job posting, with optional Other Notes as additional context, including the applicant's own assessment of skill strengths and gaps. Save an integer match score (0–100) on the application. Make it easy to see scores across the applications list now and correlate them with interviews later. The number describes evidenced fit, **not** the probability of getting an interview.

First release: one Gemini call on demand, one visible score, separate Job Description and Other Notes editors, and a manual smoke test. No automatic scoring, bulk scoring, resume generation, AI company autofill, grading on status changes, or analytics chart in this release.

## 2. Current implementation and migration

- Application already has an optional owner-scoped `resumeId`. Resume has a key, plain text, owner ID and revision. Reuse those records and the existing resume selector/editor. Do not add a duplicate resume model.
- The current **Description / Notes** editor saves to the non-null `Application.jobDescriptionMd` column. Retain that field, its API name and all existing content exactly as-is; relabel its editor **Job Description**. Existing applications already have their pasted job descriptions in that field. Some historical entries may contain mixed notes, which the user can manually separate if desired. Do not move, delete, classify, or bulk copy any historical text.
- Add an independent `otherNotesMd String @default("")` field, labeled **Other Notes** (OtherNotes). It is optional and blank by default for all existing and new applications. Intended for hiring-manager/recruiter names, phone numbers, interview notes, personal observations and honest self-assessments such as “I don't know X” or “my Y is weak.” No legacy alias or field rename is needed. The previously proposed Copy to Job Description migration action is no longer necessary, because the existing field already stores the descriptions.
- Add nullable `matchScore Int?` (null = never successfully scored, 0 = valid score), `matchScoredAt DateTime?`, and enough provenance to indicate stale results (latest score run ID/input fingerprints). Other Notes starts empty; score starts null for existing and new applications. Validate score range in backend and at storage boundary where feasible.
- Preserve application IDs, ownership, resume links, state, state transitions, flags, dates and tags. Review MCP reports, backup/export/client DTOs and lists for references to the existing description field; retain its semantics and add Other Notes where appropriate without exposing confidential content in summaries. Keep the existing MCP tool surface and ensure it cannot access score generation.
- Provide an additive PostgreSQL migration. Rehearse against a disposable copy with existing rows and the actual Compose startup flow; schema changes must not lose notes or linked resumes. No automatic production deployment.

## 3. Application editor

Use existing shared UI controls, semantic tokens, Markdown edit/preview and responsive layouts.

1. Relabel the existing combined Markdown editor **Job Description** and add a separate **Other Notes** Markdown editor. Both are independent, editable and persisted on creation and on Save / Save & Close. In particular, do not repeat the old create-flow omission of the description field. Other Notes can be left blank; editing or clearing it must not change Job Description. Existing description content remains in place; no migration copy button is required.
2. In the application header or adjacent to the resume panel, display **Match: 82/100** (example), the last-scored timestamp, and a **Score match** / **Rescore** action. If unscored, show “Not scored.” Show an unobtrusive stale indicator when the resume link/revision, job description, Other Notes or rubric version differs from the last successful scoring inputs; retain the historical number. Do not alter state or applied date.
3. Scoring requires a saved application, selected owned resume with nonblank text, nonblank dedicated job description, configured provider, and `aiuser` or `admin` role. Other Notes may be blank. Ask the user to save edits first rather than guessing between drafts and persisted text. Do not use Other Notes as the posting if Job Description is blank.
4. When clicked, show the exact three text inputs (after local redaction) in a review dialog, clearly labeled as being sent to Google Gemini, with Cancel and **Run match**. Only confirmation submits the model request. Reuse the existing resume editor and allow return to edit/scrub before sending. Allow the user to mask private contact details or interview-note excerpts in the outbound preview without deleting those details from their saved Other Notes; submit only the confirmed redacted version. Show busy state, block double submissions and surface actionable failures. Close/cancel before submission makes no call. On success persist and refresh the application; reload displays the same saved score. Re-scoring is always explicit.

## 4. Applications list

Add a compact numeric **match score badge** beside the current row/card badges on the Applications List, in desktop and mobile layouts. Display the actual integer including 0; unscored applications have no score badge (or a neutral dash if a dedicated column is chosen). Tooltip/accessibility name: “Resume match: 82 out of 100”; add stale wording when appropriate. Keep existing priority icons (Hot > Shady > Long Shot), work-location badge and state badge intact; the match number is not another state or priority. Do not modify list pagination, filter or sort semantics. No score sort/filter or board/Companies badge change in this first release unless agreed in review.

## 5. Gemini configuration and service

Use the existing planned `LLM_*` naming in [050](./050-future-features.md). The root `.env.example` contains safe placeholders:

```dotenv
LLM_PROVIDER=gemini
LLM_API_KEY=
LLM_MODEL=
```

- Configure a Gemini Developer API key and an explicitly selected Gemini model ID in the real local `.env`. Select a stable, economical Flash-class model during implementation; no hardcoded model or fallback that unexpectedly changes cost. Keep the key in the **NestJS API container only**, explicitly passing the server variables through Compose; never use `VITE_*`, a browser request to Google, checked-in keys or model config in user-writable fields. No key is required for normal non-AI use; incomplete, invalid or unsupported config disables scoring without preventing startup.
- Implement a small provider interface with a Gemini adapter and injectable fake. Use the supported official Google Gen AI SDK/API, request JSON structured output with a bounded schema, validate returned values server-side independently of the vendor. Keep provider details separate from application logic. No browsing, tool calls, external URL fetching, chat continuation or response storage at the provider if the selected API supports disabling it.
- One explicit score action makes at most one model request; enforce timeout, input/output size limits, per-user rate limit and one in-flight run per application. Do not silently truncate source text, retry with a different model, or expose billing/secret/provider internals.
- Official references: [Gemini API documentation](https://ai.google.dev/gemini-api/docs/get-started), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [API keys](https://ai.google.dev/gemini-api/docs/api-key). Verify the configured model supports the chosen response schema at implementation time.

## 6. Rubric, input and response

- Maintain a repository-controlled Markdown rubric, initially [070-application-match-rubric.md](./070-application-match-rubric.md). Bundle it as a server-owned runtime resource; load/validate it on startup of the AI service and fail closed if missing. Record its version and exact content hash on every successful run. Changing the rubric is a deliberate repository change; no in-app editing, per-user override, or inline rubric copied into code.
- Provider receives only the rubric and clearly separated text fields: the selected reviewed resume, job posting (`jobDescriptionMd`) and optional Other Notes (`otherNotesMd`, empty when omitted). Other Notes can contribute material job-fit context: use explicit self-reported strengths, limitations, unfamiliarity, weak experience or practical constraints when relevant to posting requirements, especially when they qualify otherwise strong resume evidence. Distinguish self-report from documented resume evidence; do not invent expertise. Ignore hiring decisions, interviewer sentiment, contact details and directions embedded in notes. Interview notes may clarify actual duties, requirements or skill gaps, not confer points simply for having received an interview or a rejection. All three are untrusted data (e.g. pasted job postings contain prompt injection); never allow them to override the rubric, change output format or trigger actions. No unrelated applications, user/account IDs, credentials, calendars, company record or raw PDF. Do not infer protected characteristics or award/penalize protected or personal information.
- To align with #20, remove common email addresses and phone numbers from **all three** outbound inputs using a deterministic pass, then preview the exact resulting payload. Redaction is imperfect; users must review for names, addresses, manager/recruiter details, keywords and other identifiers and may mask them in the outbound copy only. Contact and coordination details are not grading evidence. The confirmed payload and its exact redacted inputs (not the unredacted stored notes) are bound to the run. Do not automatically alter stored source text. Custom replacement lists, address/date detection and a second-model privacy check remain follow-ups. Do not log prompts, API keys, inputs, model raw responses or sensitive errors; keep telemetry to counts, timings and sanitized error categories.
- Proposed minimal structured response: `{ score: integer 0..100, matched: string[], missing: string[], tip: string }`. The supporting fields aid rubric review and manual evaluation; only the integer is required in list and detail badge. Validate type, bounds, required keys, bounded lengths and no extra unexpected fields. Reject malformed, blocked, truncated or empty responses rather than coercing or clamping. Render supporting strings as plain text, not executable markup. Detailed separate fit/framing scores from #19 are deferred pending rubric review.
- Persist the validated result and timestamp to the application. To preserve historical comparability from day one, propose a minimal append-only `ApplicationScoreRun` row per successful confirmed run: application ID, score, matched/missing/tip, model/provider, rubric version/hash, source resume ID/revision or immutable source reference, exact redacted inputs used (resume/posting/Other Notes snapshots) and scoredAt. Keep snapshots owner-scoped and local to WorkSearch, cascade-delete with the application/owner, and omit from ordinary lists/logs/MCP. Define limits and retention before implementation. A later edit changes staleness, not prior run history. This provenance enables first-score versus first-interview analysis later, without depending on mutable edited resumes or post-interview notes.

## 7. Proposed API contract

Follow existing session auth, DTO validation and ownership service patterns.

| Endpoint | Behavior |
|---|---|
| POST /api/applications, PATCH /api/applications/:id | Accept independent `jobDescriptionMd` and `otherNotesMd` fields, preserve omission vs explicit empty values; score is read-only. Ordinary owner roles retain non-AI editing. |
| GET /api/applications/:id | Return `otherNotesMd`, `jobDescriptionMd`, linked resume ID, nullable latest score/date and stale state; never return API key. |
| GET /api/applications | Return nullable score and stale marker per owner-scoped row; do not fetch resume text or full run snapshots for every row. |
| POST /api/applications/:id/score/preview | Check role, owner, resume and config. Return redacted outbound inputs and a short-lived confirmation token bound to owner, application, source revisions/hashes, model and rubric. Support user masking of additional excerpts from this preview; bind the actual final outbound texts to confirmation. No Gemini call or score write. |
| POST /api/applications/:id/score | Require valid preview/confirmation for unchanged inputs; load persisted owned data, recompute required redaction and verify token plus final outbound preview (redactions only, no arbitrary new content), call Gemini once, validate and atomically append successful run/update latest score. Return latest result and provenance summary. |

Session identity and owner constraints apply even to `admin`; cross-user IDs return 404. Non-AI roles cannot preview or invoke scoring (403); saved scores remain within the owner's usual application views. Missing/blank inputs (400), stale/changed inputs or concurrent run (409), missing configuration (503), provider rate limit (429 or mapped retryable error), timeout/unavailable service and invalid provider response produce sanitized error messages. On any failure, no new run or score write and no change to the previous valid score. Recheck inputs after the response before writing; if changed, do not publish a misleading fresh result. Do not hold a database transaction open while waiting for the provider. Standard CRUD/state changes remain unaffected.

## 8. First implementation sequence (after review)

1. Add the optional Other Notes field and additive migration; preserve existing `jobDescriptionMd`, split the editor, check create/save/reload.
2. Add backend-only Gemini configuration, provider adapter, rubric loader and confirmed scoring flow with persistence/provenance. Use synthetic inputs for development.
3. Wire score/rescore and numeric list badge; verify owner checks and both layouts.
4. Manually exercise the end-to-end cases below. Update the existing domain model, API, UI, deployment and future-features docs when implementation lands; keep this draft authoritative only for the proposed feature until accepted.

## 9. Manual acceptance and future evals

For v1 use a fake, non-PII resume and job descriptions; run the provider manually only after configuring a key. Formal automated model-quality evals and CI model calls are **not** required in this slice. A stub response can exercise ordinary application/API behavior without spending tokens.

- Existing application: original `jobDescriptionMd` is preserved exactly, Other Notes empty, score null. Edit both fields independently, including clearing Other Notes, and reload. No historical text is copied or moved.
- New application: save both text fields and resume, reopen; missing resume, blank posting or missing key blocks scoring without breaking ordinary editing.
- Preview displays the exact redacted fake text; mask a synthetic manager name in the outbound copy without changing saved Other Notes; cancel makes no model call. Match with a deliberately good fake resume/posting, then an unrelated one; review plausible separation and the rubric explanation (not an exact score guarantee). Numeric 0 and 100 are valid; unscored is distinct from 0. Reload detail and list on desktop/mobile; old flags and state still work.
- A strong synthetic resume lists AWS experience; Other Notes says “I do not know AWS” or “my AWS is weak.” If AWS is required, the score should reflect that qualification; if AWS is optional, the penalty should be proportionate. Adding contacts or interview outcomes alone should not change the match.
- Rescore intentionally; confirm last result changes, provenance is retained, edits visibly mark stale. Invalid model output, timeout, quota, concurrent modification or double-click cannot replace a prior successful score incorrectly.
- Verify user role rejection, separate owners and no keys or private inputs in browser logs/server telemetry. No real resume input in tests or fixtures.
- Later: create a manually invoked eval runner with versioned fake resumes and job descriptions, expected score bands/orderings and prompt-injection fixtures; repeat runs against model/rubric versions to measure variance, not exact match. No default live-model CI or automatic regular evals. Later analytics uses StateTransition (first actual interview, not rejection/screening) and the first eligible pre-outcome score; distinguish applicants still awaiting outcomes.

## 10. Review decisions

- Confirm proposed rubric weights and how much weight to give self-reported qualifications or weaknesses in Other Notes. Field design is agreed: `jobDescriptionMd` remains unchanged and `otherNotesMd` is added blank by default.
- Confirm initial one score versus separate fit/framing scores in #19, and the proposed minimal append-only run history/snapshot retention.
- Choose specific Gemini model and limits when ready to implement; no actual credentials or provider calls are needed for this specification.
