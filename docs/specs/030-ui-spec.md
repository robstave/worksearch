# 030 - UI Spec

## 1. Global UI and navigation

The layout protects signed-in pages. The top navigation exposes Applications Board, Applications List, Companies, Resources, Calendar and Analytics. The avatar menu offers Profile, Settings, New Event, Export Data, Check Hot, Display Mode, admin-only user management and logout. The root route opens the list.

| Route | Page |
| --- | --- |
| /login | Session sign-in |
| /applications/board, /applications/list, /applications/:id | Kanban, searchable list and application editor |
| /companies, /companies/:id | Company directory and details |
| /resources, /job-boards, /job-boards/:id | Resources entry redirects to the bookmark list. Boards have a detail/editor page. |
| /resources/notes, /resources/notes/:id, /resources/resumes | Notes list/editor and the Resumes editor |
| /resources/interviews, /resources/interviews/:id | Interviews list and story editor. Use new for creation. |
| /calendar, /events/:id | Calendar and event editor |
| /analytics/sankey, /analytics/heatmap, /analytics/timeline, /analytics/distribution | Flow, activity, duration and distribution views |
| /profile, /settings, /admin/users | Profile, timezone settings and user administration |

Entity editor routes use `new` to create a record. The frontend uses React/Vite, TypeScript and Tailwind. Shared controls live under `components/ui`. Use semantic tokens, visible focus, labeled inputs, cards, badges, toast feedback, skeletons, empty states and confirm dialogs. Light/dark mode follows the initial system preference and persists the selection in local storage.

## 2. Authentication

Sign in with email and password. Session restoration uses GET /auth/me. Successful login returns to the requested pathname, defaulting to the applications list. Invalid credentials display an inline error.

## 3. Applications Board

The board has one column per status in the [pipeline](010-domain-model.md). Each column initially loads up to 25 recent cards and indicates when more exist. Cards show company, job title, up to two tags and elapsed time. Opening a card leads to its detail page. Dragging moves it optimistically, with rollback and toast on failure. Interested cards have a Trash shortcut with confirmation and Applied cards have a Rejected shortcut. Add Application opens the full-page editor.

## 4. Applications List

The desktop table shows priority, company, job title, salary range, work location, state, applied date and update date. Mobile and tablet use cards with a sort selector. Users can sort columns, paginate, search by company/title, select any current state or filter by an applied date. Company links open the company. The row or title opens the application. The priority button toggles Hot in place.

Work-location badges retain their existing square shape, letter and theme colors. Hover or keyboard focus reveals the full meaning. Remote (R) uses info, On-site (O) warning, Hybrid (H) secondary and Contract (C) success. Missing values show a dash. These represent work location/type. Company status badges use the separate pipeline alphabet.

The priority icon shows 🔥 Hot, otherwise ⚠️ Shady, otherwise 🎯 Long Shot, otherwise a plus. Easy Apply (⚡), Cover Letter (📝) and Security Clearance (🔒) have their own saved checkboxes in the editor. The list also shows applied/interviewed/passed-on metrics and a selectable daily activity chart for 30, 60, 90 or 365 days.

## 5. Application detail

Select an existing company using the typeahead, enter a title and choose Save as Interested or Create Application (Applied). The editor supports a posting link, free-text salary range, separate optional Salary Requirements text (form only, excluded from lists), applied date, work location, priority/other flags, normalized tags and Markdown notes. Saved applications offer note preview/edit, allowed next-state buttons, Add Event, Save, Save & Close and confirmed deletion. Transition history supports editing dates/notes, date presets and confirmed reset to the first state. Moving to Ghosted from the detail page uses applied date plus 30 days when available. For applications created over three months ago, moving to Rejected uses applied date or creation time.

## 6. Companies

Search by name, filter favorites or revisits and paginate 20 at a time. Desktop columns are Name, Website, Starred, Revisit, Apps, Application Statuses and Actions. The count links to the application list searched by company name. Each application has one focusable, colored letter with a tooltip containing its job title, full status and available applied/latest transition dates. Badges wrap, including repeated statuses. Companies without applications show zero and a dash.

Only the Companies table uses this column arrangement. A fixed table layout and colgroup reserve space for names, websites and badges while keeping flags, counts and actions compact. Names and URLs truncate with a full-text title. Overflow scrolls horizontally. Below the large breakpoint the same controls and statuses appear on cards.

Star and revisit are direct toggles. The ellipsis menu offers Edit company, New application (preselects company) and Delete company (confirmation). Details support name, website, Markdown notes, flags, Save & Add Application, links to application detail, inline Hot toggles, events and visit history with optional status and notes. In company detail, each application link shows its saved match score inline after the small applied date, wrapping as needed without a separate column. Show the score alone when undated, include zero and omit missing scores.

## 7. Calendar, analytics and resources

- Calendar shows a monthly grid, upcoming events and recent past events. Open an event to edit, or start one with date/company/application context. Confirmable event types show a checkbox and adjustable follow-up scheduling. Notes support Markdown.
- Sankey shows weighted all-time transitions. The heatmap shows daily application counts over the past year with links to date-filtered list results. The swimlane charts duration by state, with terminal markers and a date-range selector. Distribution shows work locations, top tags and hot interview follow-ups with direct View in List and Unhot controls.
- Job boards have a name, optional external link, previewable Markdown notes and a favorite. An outlined or filled star toggles in place. Desktop header sorting and the card sort selector support favorites first or last.
- Resources → Interviews shows a searchable table (cards below 1024px) with title, story and notes excerpts, custom tags and created/updated dates. Select a record to rehearse from Markdown previews, edit either text field, or add and remove tags. Only Title is required. Save returns to the list. Confirm before deleting.
- Notes have a name, a value with a Copy action, and Markdown content. In Resources → Resumes, assign a readable key, paste text or select a PDF. PDF.js extracts text on-device. Scanned or unreadable PDFs show a paste fallback. Review and manually edit the text, optionally scrub common emails and North American phone numbers, then Save or Cancel. Scrubbing is a draft operation and may miss identifiers. Applications offer an optional owner-scoped resume selection and the same inline editor. Saving a shared resume from an application makes a named copy and relinks only that application.

## 8. Shared interaction and accessibility

Shared Radix-backed tooltips open on hover/focus. Row action menus use a labeled ellipsis, icons and descriptive items. They open outside table overflow, support arrow keys, selection, Escape and outside dismissal. Destructive items have distinct styling and retain confirmation dialogs. The application status catalog supplies names and tokens for badges, board indicators, transitions, chart legends and chart data in both themes.

## 9. User settings and administration

Profile displays email, role, timezone and the shared Job Profile editor. Settings saves timezone on the user. Export Data downloads selected application, company and event fields as JSON. Check Hot clears stale priority flags. The admin user table/card menu offers Edit user, Set password, Clear data and Delete user. Self-delete is disabled. Creating or editing users and setting passwords use dialogs. UI errors use inline messages or toasts as appropriate.

## 10. Implementation gaps

The list's Hot sort always puts hot items first even when ascending is requested. Company count links use a name search, so similarly named companies can share search results. These are existing implementation discrepancies. Proposed workflows are recorded in the [backlog](050-future-features.md).

## 11. Match scoring

Resources → Resumes and Profile edit the same optional Job Profile. Application
creation and editing save Job Description and Other Notes independently.
After saving a posting and linking a resume, aiuser and admin can choose Score
match or Rescore. Review all four redacted fields, select private text and use
Mask selection as needed. Cancel to edit originals. Only Run match sends to
Google Gemini. Contact removal is imperfect. Read-only Score Notes appear as
plain text beneath the latest score and time. Stale scores remain visible.
Desktop rows and mobile cards show a numeric badge including zero. Unscored
applications have no badge. Sorting, filtering and priority flags are unchanged.
