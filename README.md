# PMS Workspace

Internal PMS team task, workflow and operations management application built on Google Apps Script V8 and private Google Sheets.

**Release:** v2.x staging (2026-12-10). Baseline b4122ae passed 47 backend/integration tests, 33 synthetic Chromium scenarios, and [staging publication](https://github.com/supranhoo/PMS_Workspace-/actions/runs/48497857529). This is not production approval. Live multi-user authentication and end-to-end acceptance are pending.

## Documentation
| Document | Purpose |
|---|---|
| [Agent handover](agent.md) | Living progress register, pending work, acceptance criteria and cross-agent continuation protocol |
| [AGENTS.md](AGENTS.md) | Coding-agent entry point |
| [SSOT](SSOT.md) | Current functional specification, role rules, data dictionary, formulas, release status and boundaries |
| [Access control audit](docs/ACCESS_CONTROL.md) | RPC inventory, permission hardening and proposed Team Lead scope |
| [ADR](ADR.md) | Architecture decisions, alternatives, consequences and proposed changes |
| [User guide and UAT](docs/USER-GUIDE-AND-UAT.md) | Board usage, role guidance and live acceptance checklist |
| [Deployment and recovery](docs/DEPLOYMENT.md) | Environment setup, release procedure, acceptance, backup and rollback |
| [Staging PR #1](https://github.com/supranhoo/PMS_Workspace-/pull/1) | Development and review history |
| [CI and deployment](https://github.com/supranhoo/PMS_Workspace-/actions) | Automated test and publication evidence |

## Features
- Board-first All Tasks landing, inline creation and subtasks, project phases, prerequisites, typed custom columns, saved views, project templates, manual ordering, advisory attention rules and user profile photos.
- Management Overview, My Workspace, Team Board with sortable list, filters, pagination, Kanban and task drawer.
- Assignment, milestones, discussion, private document links, audit history, bulk status/deadline/owner updates.
- Daily review, commitments, calendar and project timeline.
- Monthly PMS snapshots, recorded-period discovery, stage comparison, reconciliation; Organizational KPI propagation and daily compliance.
- New Joiner KRA, KRA Mapping, LMS Roadmap, Policy Management, PMS Application and Recruitment CRM views; configurable workstreams and templates.
- Team workload, admin delivery and ageing reports, commitment adherence and CSV reports.
- Admin user directory, profile and reporting hierarchy, role reference, last app visit, audit logs, private CSV import and optional reminders.

## Architecture
Browser HTML/CSS/JavaScript -> google.script.run -> Apps Script -> private Google Sheets. GitHub contains code, documentation and synthetic tests, not the runtime database. Google account identity plus a server-enforced allowlist controls access. Active roles are Admin, Team Lead, Member and Viewer; the project owner is a protected Admin. Team Lead has own/direct-report task access and scoped editing; Admin alone creates, assigns and revises deadlines. Member and Viewer retain shared reads. Workstreams are informational; reporting manager determines Team Lead scope.

## Repository layout
- src/Code.gs — server authorization, task and operations services, Sheets schema and migrations.
- src/Index.html — frontend and RPC calls.
- src/appsscript.json — Apps Script V8 manifest and Asia/Kolkata timezone.
- tests/smoke.test.mjs — backend and mocked integration tests.
- tests/browser.test.mjs — Chromium frontend acceptance scenarios with synthetic RPC responses.
- .github/workflows/ — CI and existing staging deployment automation.
- SSOT.md, ADR.md, docs/DEPLOYMENT.md — maintained project documentation.

## Setup and deployment
1. Use a company-approved Google account and private storage; confirm HR data governance requirements. Keep the repository private for corporate use.
2. Create or use the existing standalone Apps Script project; enable Apps Script API. Configure CLASP locally with rootDir src, or use existing CI secrets CLASPRC_JSON and CLASP_JSON. Never commit credentials, .clasp.json or production data.
3. Configure ADMIN_EMAIL in Script Properties. Run initializeWorkspace from the editor as the configured owner. For an existing installation it verifies/migrates the schema; never remove DB_ID or reinitialize the live database.
4. Deploy as web app executing as owner, owner-only during staging. Open the /macros/s/.../exec link, not the library documentation page.
5. Add approved Google identities through Administration. Confirm each intended user can authenticate; stop if active email is unavailable. Never grant direct spreadsheet access to ordinary users.
6. Push reviewed staging changes to feature/team-workflows. CI runs backend and Chromium tests before CLASP synchronizes and publishes to the existing web app deployment.
7. Complete [release acceptance](docs/DEPLOYMENT.md), separate backup/restore drill and owner signoff before production access.

## Local tests
Requires Node.js 22 and a supported Chromium environment (CI uses Ubuntu 24.04).

    node --test tests/smoke.test.mjs
    npm install --no-save --package-lock=false playwright@1.51.1
    npx playwright install chromium
    node --test tests/browser.test.mjs

On Linux CI, install Chromium OS dependencies with npx playwright install --with-deps chromium. Tests use simulated Apps Script services and synthetic records. They do not authenticate to Google, write live Sheets data or prove live multi-user access.

## Data and security
16 base tables, with User_Profiles and User_Visits created lazily. Keep DB_ID and backups private. Imported gaps remain visible; source owners do not imply login access. Task changes use version validation, locks and audit records; bulk operations are not transactional. Reminders require owner opt-in and installed trigger; no email is sent merely by saving settings. Document links retain Drive ACLs. Reports reflect current ownership/status and available audit evidence, not immutable appraisal history.

## Release gates and open items
- Verify authenticated Admin/Member/Viewer and rejected inactive/unknown accounts across intended Google identities.
- Complete live task, workflow, reporting, operations and admin acceptance; mobile, accessibility and performance review.
- Backup copy and key-table verification completed; isolated restore drill pending.
- Confirm corporate storage approval, private repository/secret governance and owner production signoff.
- Broader Team Lead delegation and full Member/Viewer record-level confidentiality remain unresolved. External PMS integration, general binary document upload and native XLSX/PDF exports are not implemented.

## Current maintenance update
The v2.1 authorization-hardening patch and expanded regression suite passed 27 backend and two Chromium tests ([CI evidence](https://github.com/supranhoo/PMS_Workspace-/actions/runs/48268655289)); matching-code staging publication succeeded. That was the prior release; scoped Team Lead editing is now implemented and verified in the newer staging baseline. Broader delegated permissions are not enabled.

The verified baseline includes recorded-month discovery, independent calendar/review selection and locked administrator rechecks. Use agent.md for the next task, current blockers and newer verification evidence.

## Maintenance
Record active work and session checkpoints in agent.md, and transfer verified completed functionality to SSOT. Update SSOT for every functional/schema/permission change, ADR for significant architecture decisions, README for onboarding and DEPLOYMENT for release or recovery changes. Do not publish HR records, personal identities, private database identifiers, backup URLs or credentials in repository documents.
