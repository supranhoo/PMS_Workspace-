# PMS Workspace
Internal task management web app using Google Apps Script and Google Sheets.

## Setup
Create a standalone Apps Script project, enable the Apps Script API, install `@google/clasp`, and connect the project with a local `.clasp.json` (never commit credentials or project configuration). Copy or push the files under `src/` with clasp. Set script property `ADMIN_EMAIL` to the administrator's Google account. Run `setupWorkspace_` from the editor as the owner. Deploy as a web app executing as the owner, restricted to your Google Workspace organization. Verify active-user email is available for every authorized account; the app denies access if identity is unavailable. Add authorized users to the Users sheet. Do not share the underlying spreadsheet with ordinary users.

## Scope
Initial MVP: task board, owner assignment, priorities, status, deadlines, blockers and activity log. Later: recurring checks, PMS snapshots, policy milestones, onboarding, LMS roadmap and integrations.

Never commit employee records, production exports, tokens or secrets. Use a private runtime spreadsheet. Deployment and user acceptance tests are required before production use.
