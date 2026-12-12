# 000 - Overview

WorkSearch tracks job applications by company, records their progress and schedules follow-ups. Each signed-in user has a separate workspace. NestJS serves a session-cookie REST API over PostgreSQL and Prisma. React, Vite and Tailwind provide the web interface.

## Pages and workflows

| Area | What users can do |
| --- | --- |
| Applications List | Search, filter and sort applications, toggle Hot, review summary counts and select an applied date on the activity chart. This is the default landing page. |
| Applications Board | Review the twelve stages, open application details and move cards through allowed transitions. |
| Companies | Search, favorite, flag for revisit, see the status of each application and log company visits. |
| Resources | Bookmark and star job boards, preview board notes, save notes with copyable values and open the Resumes placeholder. |
| Calendar | Browse a month, upcoming and past events. Schedule interviews, confirm appointments and create follow-ups. |
| Analytics | Explore Sankey flows, daily activity, per-application timelines and work-location/tag distributions with a hot-interviews list. |
| Account | Inspect the profile, save a time zone, switch themes, download selected records as JSON or log out. Administrators can manage users. |

## Specification guide

The [domain model](010-domain-model.md) defines the lifecycle, fields and ownership. The [API contract](020-api-contract.md) describes requests and responses. The [UI spec](030-ui-spec.md) covers routes, controls and visual conventions. Local setup is in [deployment](040-deployment.md).

## Planned work

Resume storage, CSV exchange, JSON restore, bulk actions, additional board sorting and integrations remain proposals. See the [backlog](050-future-features.md).

The [WorkSearch MCP proposal](060-local-mcp.md) connects laptop clients to Pearl over private HTTPS using owner-bound tokens, with optional local stdio. It defines tools for company and application queries, company updates, job boards, calendar events and application status changes.
