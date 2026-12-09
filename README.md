# PMS Workspace
Internal task management web app using Google Apps Script and Google Sheets.

## Setup
Create a standalone Apps Script project, enable the Apps Script API, install `@google/clasp`, and connect the project with a local `.clasp.json` (never commit credentials or project configuration). Copy or push the files under `src/` with clasp. Set script property `ADMIN_EMAIL` to the administrator's Google account. Run `setupWorkspace_` from the editor as the owner. Deploy as a web app executing as the owner, restricted to your Google Workspace organization. Verify active-user email is available for every authorized account; the app denies access if identity is unavailable. Add authorized users to the Users sheet. Do not share the underlying spreadsheet with ordinary users.

## Scope
Initial MVP: task board, owner assignment, priorities, status, deadlines, blockers and activity log. Later: recurring checks, PMS snapshots, policy milestones, onboarding, LMS roadmap and integrations.

Never commit employee records, production exports, tokens or secrets. Use a private runtime spreadsheet. Deployment and user acceptance tests are required before production use.

## Team workflows (0.2 draft)
New installations automatically create Subtasks, Comments and Daily_Review sheets. Existing installations: run migrateWorkspace_ from the editor as the configured owner before deploying the new version. The review screen shows open due/overdue, waiting and blocked tasks; admins record dated decisions. Members may edit owned tasks; all allowlisted users can read the team board; viewers cannot write. Use only data appropriate for the entire authorized team.

## Acceptance checklist (not yet executed)
- Owner setup and repeat migration preserve existing tasks.
- Deny unknown accounts and accounts with unavailable identity.
- Verify viewer cannot write and member cannot change another owner's task.
- Create task, add subtask, attempt completion while subtask is open, finish subtask and close parent.
- Post comments and record review decision; verify persistence after refresh.
- Check original due date, concurrent editing conflict, filters and mobile layout.
- Verify blocked and due-today tasks appear in daily review in Asia/Kolkata timezone.
- Verify HTML-like user text renders as text and spreadsheet formulas are rejected.

No production deployment or runtime validation has been performed.

## Operational dashboards (0.3 draft)
Run migrateWorkspace_ as owner before deploying. Adds PMS_Snapshot, Org_KPI and Compliance_Log. Admins enter monthly review snapshots and KPI owner counts manually; no external PMS integration is configured. Snapshot comparison uses the latest two recorded dates, not necessarily consecutive days. Compliance checks are generated on access for the current India date; weekly mapping check appears on Mondays. Authorized members can record evidence or blockers; viewers are read-only. No production data is seeded.

Additional acceptance tests (pending): verify snapshot totals and discrepancies, date filtering, integer validation, propagation cannot exceed mapping, daily rollover, Monday check, evidence required, and role restrictions. Validate identity availability in actual deployment before entering internal data.

## Structured workflows (0.4 draft)
Run migrateWorkspace_ as the configured owner before deployment to add Workflow_Meta. Admins can create New Joiner KRA, KRA Mapping, Policy Management and LMS Development workflows; each creates a central task and standard subtasks. Milestone progress is derived from subtasks, and parent closure requires all subtasks to be done. User administration allows adding and updating Admin, Member and Viewer accounts. Desktop navigation uses a fixed sidebar, with horizontal navigation on smaller screens. All authorized users can read team records, so restrict access to appropriate staff. No automatic PMS integration, user removal, or production data import is provided yet.

Additional acceptance tests (pending): create each workflow type; verify generated milestones, permissions, shared task visibility, progress and closure validation; verify admin-only account updates and protection against downgrading the owner; test responsive navigation and concurrent updates. Runtime and deployment remain unverified.

## Management reporting (0.8 draft)
Run owner migration before deployment. Management reports show current ownership and current status, selected original-deadline cohort, audited on-time closures, dated commitments and current open-task ageing. Unknown closure and age are shown separately. This is not an immutable historical appraisal report: reassignment, reopening and cancellation can affect results. CSV export contains internal data and must be handled privately. Escalations default to three calendar days overdue, require an authorized admin recipient, and only run when the owner explicitly enables reminders and installs the trigger. No email is sent when settings are saved. Configure REMINDERS_ENABLED=true only after approval; run configureReminderTrigger_ as owner. Set false to stop delivery. Test reminder quotas, duplicate suppression, role changes and date ranges in staging.

## Release candidate (1.0 RC1)
Run migrateWorkspace_ as owner to create the new configuration and attachment tables. Administrators can add workstreams and save milestone templates; changes affect new workflows only. Existing tasks retain their milestones. Task owners and admins can attach Google Drive/Docs HTTPS links; access to documents is governed by existing Drive permissions. Do not use publicly shared links for confidential records. User deactivation preserves history and requires resolution of open tasks and commitments. Timeline uses planned start dates or recorded creation dates, not dependency scheduling. Validate all modules in a restricted staging deployment before importing real HR data. Native XLSX/PDF export, binary uploads and external PMS integration are outside this release candidate. Previous 0.9 smoke checks passed; latest checks and live acceptance remain required.
