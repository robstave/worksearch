# 010 - Domain Model

## 1. Tenancy and ownership

A User has a unique email, bcrypt password hash, role (`user`, `aiuser` or `admin`) and time zone (default `America/New_York`). Companies, applications, calendar events, notes, job boards and tag namespaces carry `ownerId`. Related visits and transitions are accessed through their parent. Administrative user actions have separate role checks. Ordinary lists remain scoped to the current user for every role.

## 2. Application pipeline

The identifier is stored in PostgreSQL and returned by the API. The web catalog in `apps/web/src/lib/stateColors.ts` supplies labels, distinct company-badge letters and theme tokens. Tokens resolve against the active theme in `index.css`. The three interview rounds use consecutive letters.

| Identifier | Display name | Letter | Color token | Allowed next states |
| --- | --- | --- | --- | --- |
| INTERESTED | Interested | I | info | Applied, Trash |
| APPLIED | Applied | P | warning | Screening, Rejected, Ghosted, Trash |
| SCREENING | Screening | S | primary | Interview, Rejected, Ghosted, Trash |
| INTERVIEW | Interview | A | info | Interview 2, Offer, Rejected, Ghosted, Trash |
| INTERVIEW_2 | Interview 2 | B | info | Interview 3, Offer, Rejected, Ghosted, Trash |
| INTERVIEW_3 | Interview 3 | C | info | Offer, Rejected, Ghosted, Trash |
| OFFER | Offer | O | success | Accepted, Declined, Rejected, Ghosted |
| ACCEPTED | Accepted | Y | success | Terminal |
| DECLINED | Declined | D | warning | Terminal |
| REJECTED | Rejected | R | destructive | Terminal |
| GHOSTED | Ghosted | G | secondary | Terminal |
| TRASH | Trash | T | muted | Terminal |

The UI creates Interested or Applied applications. Each creation records an initial transition with a null source. A move validates the destination, records the transition and updates the application. Reset restores the earliest transition's state and removes later history. Permanent deletion is a separate operation.

## 3. Entities

| Entity | Stored data and relationships |
| --- | --- |
| Company | Name unique per owner, optional website, Markdown notes, star and revisit flags, timestamps. Has applications, visits and company tag mappings. |
| CompanyVisit | Company, visit timestamp, optional note and status. |
| Application | One role at one company. Job title, optional posting URL and independent optional free-text salary range and salary requirements, Markdown description, string tags, current state, work location, flags, applied date and timestamps. |
| StateTransition | Application, source/destination, transition timestamp, optional note and actor. Users can edit the date and note. |
| Event | Owner, title, type, scheduled time, Markdown notes, confirmed flag and optional company/application. Deleting a linked company/application clears the calendar reference. Calendar events are distinct from the older ApplicationEvent relation on application detail. |
| JobBoard | Owner, name, optional link, Markdown notes, timestamps and `starred Boolean @default(false)`. Existing bookmarks receive false on migration. |
| Note | Owner, name, optional copyable value, Markdown notes and timestamps. |
| Interview | Personal rehearsal story, independent of applications and interview stages. Required owner (cascade delete), trimmed nonblank title, storyMd and notesMd (empty by default), free-form tags (empty string array by default), createdAt and updatedAt. |
| Tags | CompanyTag, ApplicationTag and their mapping tables exist. The current application editor saves its tags in Application.tagsList. |

Deleting a company cascades to its applications and visits. Deleting an application cascades to its transitions. Deleting the user cascades to owned records.

## 4. Dates, types and flags

- `appliedAt` is a stored, editable date. Creating or first moving into Applied sets it if omitted. Date-only inputs retain their calendar day in list and badge displays.
- `lastTransitionAt` is the maximum recorded transition timestamp. It can be null. Updating the title, notes or Hot flag does not constitute a status update.
- Work location is nullable, with a schema default of Hybrid. Compact badges use **R** Remote (`REMOTE`), **O** On-site (`ONSITE`), **H** Hybrid (`HYBRID`) and **C** Contract (`CONTRACT`).
- Security Clearance records whether the listing involves any clearance, including Top Secret. It defaults to false and stores neither a level nor the applicant’s clearance status.
- Easy Apply, Cover Letter, Shady, Long Shot, Security Clearance and Hot are independent booleans. The list's priority control shows Hot first, then Shady, then Long Shot, then a plus. Activating it toggles Hot only. Turning Hot on stamps `hotDate`. Turning it off clears that date. Check Hot clears flags older than one calendar month.
- Calendar types are Screening, Interview, Tech Screening, Todo, Meetup, Follow-up, Call, Deadline, None and Other. The event form offers confirmation and a separate follow-up for Screening, Interview, Tech Screening and Call. A follow-up inherits the links and defaults to seven days later.

### Resume

A Resume has a stable ID, owner ID, owner-unique readable key, reviewed plain text and revision for concurrent edits. Application.resumeId is nullable. A composite foreign key enforces matching ownership. PDF bytes and drafts stay on the device.

### Application match

Each User owns one optional Markdown jobProfileMd and independent profileRevision.
Application keeps jobDescriptionMd unchanged and adds otherNotesMd (default empty).
matchTextRevision changes when either application text changes. matchScore (integer
0–100), scoreNotesMd, matchScoredAt and matchFingerprint start null. The fingerprint
covers the text revision, linked resume ID/revision, profile revision and rubric hash.
A later change marks the result stale and preserves its explanation.

ApplicationScoreRun is appended in the same transaction as the latest pair.
It records the validated output, provider/model, rubric version and SHA-256,
resume ID/revision, profile revision, reviewed input snapshots and timestamp.
Snapshots are sensitive. They stay local for the lifetime of the application,
including after source edits or profile clearing. Application or owner deletion
cascades to runs. Admin Clear data also clears the profile. Lists, MCP and
ordinary exports do not include snapshots.
