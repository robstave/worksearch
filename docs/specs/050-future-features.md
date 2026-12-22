# 050 - Future Features

This document tracks feature requests and enhancements planned for future iterations.

## Status: 🔲 Not Yet Implemented

---

## Company Autofill (AI-Enhanced Data Entry)

### Overview

Add an "Autofill with AI" button to the Company detail/edit page that uses an LLM to automatically research and populate company information fields.

### User Flow

1. User opens a Company page (new or existing)
2. User clicks "Autofill with AI" button
3. System makes an LLM API call (OpenAI/Anthropic via Langchain) with a research prompt
4. AI gathers information about the company:
   - LinkedIn company page URL
   - Glassdoor page URL
   - Careers/Jobs page URL
   - Google Maps link (if local/physical location)
   - Company description/summary
   - Industry/sector
   - Employee count estimate
   - Founded year
   - Any other relevant data points
5. Results are presented in a dialog/modal with a table of key-value pairs
6. User reviews the table and selects which fields to apply (checkboxes)
7. User clicks "Apply Selected" or "Cancel"
8. Selected fields are populated into the company form

### Technical Requirements

#### Backend

- New endpoint: `POST /api/companies/:id/autofill` or `POST /api/companies/autofill-research`
- Request body: `{ companyName: string, website?: string }`
- Integration with Langchain
- LLM API key configured in `.env`:
  ```
  LLM_API_KEY=sk-...
  LLM_PROVIDER=openai  # or anthropic
  LLM_MODEL=gpt-4o     # or claude-3-5-sonnet-latest
  ```
- Response format:
  ```json
  {
    "suggestions": [
      { "field": "linkedin", "value": "https://linkedin.com/company/...", "confidence": "high" },
      { "field": "glassdoor", "value": "https://glassdoor.com/...", "confidence": "medium" },
      { "field": "careers", "value": "https://company.com/careers", "confidence": "high" },
      { "field": "googleMaps", "value": "https://maps.google.com/...", "confidence": "low" },
      { "field": "description", "value": "...", "confidence": "high" },
      { "field": "industry", "value": "Technology", "confidence": "high" }
    ]
  }
  ```

#### Schema Changes

Extend `Company` model with new optional fields:
- `linkedin: String?`
- `glassdoor: String?`
- `careersPage: String?`
- `googleMaps: String?`
- `description: String?`  (or `descriptionMd: String?`)
- `industry: String?`
- `employeeCount: Int?`
- `foundedYear: Int?`

#### Frontend

- Add "Autofill with AI" button to Company page (visible when editing/creating)
- Loading state while AI processes request
- Modal/dialog component to display results:
  - Table with columns: Field | Value | Confidence | [Checkbox]
  - "Select All" / "Deselect All" helpers
  - "Apply Selected" and "Cancel" buttons
- Populate selected fields into the form
- Toast notification on success/error

#### LLM Prompt Design

```
You are a research assistant. Given a company name and optional website, 
research and return as much factual information as possible about the company.

Company Name: {companyName}
Website: {website}

Please find and return the following information in JSON format:
- linkedin: LinkedIn company page URL
- glassdoor: Glassdoor review page URL  
- careers: Careers/jobs page URL
- googleMaps: Google Maps link (if physical location)
- description: Brief company description (2-3 sentences)
- industry: Primary industry/sector
- employeeCount: Estimated employee count
- foundedYear: Year founded

Return ONLY valid JSON. If a field cannot be found, omit it or set to null.
Include a "confidence" field for each item: "high", "medium", or "low".
```

### Design Considerations

- **Rate limiting**: Consider rate-limiting the autofill API to prevent abuse
- **Caching**: Cache results by company name for 24-48 hours to reduce API costs
- **Error handling**: Gracefully handle LLM API failures (show user-friendly message)
- **Privacy**: Ensure no sensitive user data is sent to external LLM APIs
- **Cost control**: Monitor LLM API usage and implement spending limits
- **Validation**: Validate URLs returned by LLM before saving

### Related Specs

- [010-domain-model.md](./010-domain-model.md) - Company entity
- [020-api-contract.md](./020-api-contract.md) - API endpoints
- [030-ui-spec.md](./030-ui-spec.md) - Company page UI

---

## Other proposed work

- Resume follow-ups (#20) include address/date handling, profile-managed literal company/keyword replacements, optional Claude Haiku review and Nemotron evaluation. The initial Gemini score and Score Notes (#19) are implemented. Follow-ups include synthetic calibration, separate fit and framing scores and interview analytics. The current editor uses local email/phone regex only.
- Inline company creation from the application editor. Today the typeahead selects existing companies and the company editor offers Save & Add Application.
- User-selectable sorting within Kanban columns and touch drag improvements.
- Bulk tagging, moving and trashing from the applications list.
- CSV import/export, JSON restore and a complete backup/export format. The avatar menu already downloads selected fields as JSON.
- Self-service password changes. Administrators can set a user's password.
- Additional tag-management endpoints, age-in-state sorting and more detailed reporting.

## Previously proposed features now available

Calendar CRUD, confirmation and optional follow-ups, editable transition history, the heatmap, swimlane, distribution analytics, both display modes, saved timezone, user administration and searchable resources are implemented. Current behavior and limitations are documented in the [UI spec](030-ui-spec.md) and [API contract](020-api-contract.md).

## Telegram Integration (Future)

### Goal

Send proactive reminders via a Telegram bot to alert the user about:

- **Unconfirmed upcoming interviews/screenings** — e.g., 24 h before: _"You haven't confirmed your 2 pm interview with Acme tomorrow"_
- **Pending follow-ups** — e.g., _"You have a follow-up due for your Google interview from last week"_
- **Application state staleness** — e.g., _"No activity on 5 applications in 30+ days"_

### Implementation Approach

- Bot token stored in user settings or environment variable (`TELEGRAM_BOT_TOKEN`)
- Telegram chat ID configured per user (stored in User record)
- Cron job in the API using NestJS `@Cron` decorator to fire daily reminder checks
- Per-event opt-out toggle (future enhancement)
- Configurable lead time: default 24 h before event for confirmation reminders, day-of for follow-up reminders

### Dependencies

- `node-telegram-bot-api` or `telegraf` npm package

### Priority

**Low**. The current API has no reminder scheduler or Telegram integration.