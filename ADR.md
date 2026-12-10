# PMS Workspace — Architecture Decision Record (ADR)
Updated: 2026-12-09 | Release: v2.0 staging

This is a consolidated decision register reconstructed from implemented source and deployment history. Dates below describe the current documented baseline, not invented historical approval dates. "Accepted" means adopted in the current implementation; production approval remains separate.

| ID | Decision | Status |
|---|---|---|
| ADR-001 | Apps Script + private Sheets | Accepted |
| ADR-002 | Google identity and protected owner | Accepted, live multi-user validation pending |
| ADR-003 | Central task register and normalized workflow sheets | Accepted |
| ADR-004 | Version checks, locks and audit history | Accepted |
| ADR-005 | Private import and operational snapshots | Accepted |
| ADR-006 | Vanilla HTML UI and responsive shell | Accepted |
| ADR-007 | GitHub-driven staging release | Accepted |
| ADR-008 | Automated browser release gate | Accepted |
| ADR-009 | Employee profiles separate from permissions | Accepted |
| ADR-010 | Reporting semantics and data provenance | Accepted |
| ADR-011 | Optional reminders and private document references | Accepted |
| ADR-012 | Backup and recovery | Accepted, restore drill pending |
| ADR-013 | Team Lead and record-level access | Original proposal; partial implementation documented in ADR-016 |
| ADR-014 | Recorded review period discovery | Accepted; staging verified |
| ADR-015 | Reauthorize writes under shared lock | Accepted; staging verified |

## ADR-001 — Apps Script + private Sheets
**Context:** Small internal workspace with low infrastructure overhead.
**Decision:** Apps Script V8 serves HTML and RPC methods; Google Sheets is runtime storage, located using DB_ID. No standalone database server.
**Alternatives:** SQL-backed application, hosted SPA/API, direct spreadsheet UI.
**Consequences:** Simple deployment and maintenance; execution quotas, read/write latency, concurrency limits and lack of transactions. Reassess database architecture if team scale or confidentiality requirements exceed this model.

## ADR-002 — Google identity and protected owner
**Context:** HR operational data requires explicit access control.
**Decision:** Authenticate via Session.getActiveUser().getEmail() and active Users allowlist. Reject blank/unknown/inactive identities. Roles Admin, Member and Viewer; ADMIN_EMAIL identifies a protected Admin. Non-owner Admin cannot manage administrator privileges. Never substitute effective-user email for the caller's identity.
**Alternatives:** Anonymous links, local password store, separate identity provider.
**Consequences:** Google deployment access and app allowlist are separate controls; adding a user is insufficient if Google cannot expose their identity. All active users can read shared team records. Owner-only staging remains the safe default until corporate identity and multi-user tests succeed.

## ADR-003 — Central register and workflow sheets
**Context:** Different workstreams share assignments, deadlines and milestones.
**Decision:** Tasks is the common register; use task IDs to link milestones, comments, documents, metadata, commitments and activity. Template changes apply to new workflows. Idempotent base migration preserves existing records.
**Alternatives:** Separate task tables per module; overwrite workflow definitions on existing items.
**Consequences:** Unified reports and task board; application must maintain references and validate links. Optional profile/visit tables are lazy-created.

## ADR-004 — Version checks, locks and audit
**Context:** Concurrent updates and due-date changes need accountability.
**Decision:** Use task version tokens, script locks, original deadlines, revision reasons and Activity before/after records. Validate bulk selection before starting writes. Require completion of subtasks before closing a task.
**Alternatives:** Last-write-wins; fully transactional SQL.
**Consequences:** Stale updates are rejected and changes traceable; Sheets writes and audit append are not atomic and history is not immutable. Reconcile partial failure rather than blindly replaying requests.

## ADR-005 — Private import and snapshots
**Context:** Existing task register has gaps and legacy dates.
**Decision:** Import through private storage; preserve source notes, unknown dates and unassigned/unverified owners; never grant login rights from ownership. CSV validation and import keys prevent duplicate replay. Manual PMS snapshots retain reported totals and stage counts even if inconsistent.
**Alternatives:** Seed employee records in GitHub; infer missing owners/deadlines; silently reconcile counts.
**Consequences:** Explicit data-quality queues and uncertainty, with no fabricated evidence. Public source control contains only synthetic examples.

## ADR-006 — Vanilla HTML UI
**Context:** Apps Script HTML service and internal operational workflow.
**Decision:** Vanilla HTML/CSS/JS, grouped navigation, overview, paginated list, Kanban, task drawer and responsive tables. Render dynamic text through textContent; no external frontend framework.
**Alternatives:** React/Angular bundled client; raw spreadsheet UI.
**Consequences:** Lightweight delivery and fewer dependencies; frontend file is large and maintainability will require modularization. Mobile and keyboard acceptance still needed.

## ADR-007 — GitHub-driven staging
**Context:** Avoid repeated manual clasp pushes.
**Decision:** feature/team-workflows stages changes; GitHub Actions runs checks then CLASP sync and updates the existing deployment. Store CLASPRC_JSON and CLASP_JSON in repository secrets and remove local temporary files after use.
**Alternatives:** Manual deployment, automatic publication from unreviewed branches.
**Consequences:** Stable application URL and reproducible builds; broad OAuth token and workflow-write access are sensitive. Use private repo, trusted collaborators, protected workflows and reviewed production release. No secrets, personal records or DB identifiers in documentation.

## ADR-008 — Browser release gate
**Context:** Syntax and mock backend tests alone miss rendering problems.
**Decision:** Node 22 smoke/integration suite plus Playwright Chromium desktop Admin and mobile Member tests using synthetic RPC data; pin Ubuntu 24.04 after runner incompatibility. Require both suites before publication.
**Alternatives:** Syntax-only checks; authenticated live CI with production data.
**Consequences:** Regression protection without exposing HR data. Baseline 0c5e7d6 passed checks and staging publication. Browser mocks do not validate real identity or Google services; live UAT remains mandatory.

## ADR-009 — Profile separation
**Context:** Employee metadata must not implicitly grant access.
**Decision:** Users contains login identity and role; User_Profiles contains employee metadata, reporting relationships and informational workstreams. User_Visits records last authorized app access on a best-effort basis.
**Alternatives:** Authorize from department or profile assignment; track Google authentication events.
**Consequences:** Explicit role management, duplicate nonblank employee-code checks and cycle prevention. Profile assignment does not scope data access. No Google account login history is captured.

## ADR-010 — Reporting semantics
**Context:** Historical records have incomplete creation and closure evidence.
**Decision:** Use original due date cohorts, current owner/status, audit-derived closure and commitment dates, unknown categories and explicit PMS reconciliation. Import timestamp is not task creation. Org KPI is current owner-level count, not monthly history.
**Alternatives:** Assume migrated tasks were created at import, estimate completion date, treat reports as immutable appraisal.
**Consequences:** More honest reporting, but changes in task assignment/status can change historical-looking results. Do not use these metrics as standalone appraisal evidence.

## ADR-011 — Optional notifications and private links
**Context:** Reminders and attachments involve external permissions.
**Decision:** Notifications are owner opt-in via script property and trigger; default escalation threshold three days; eligible administrator recipient. Attachments are Google Drive/Docs HTTPS links, not uploaded files; existing Drive ACLs govern access.
**Alternatives:** Default email sending; duplicate documents into the app.
**Consequences:** Avoid unapproved sending and storage duplication; reminder delivery, trigger and quotas need live verification. Private documents must remain private.

## ADR-012 — Recovery
**Context:** Private Sheets data and Apps Script versions need separate recovery.
**Decision:** Keep private owner-only spreadsheet copies; verify key tables. Restore drill must use a separate staging project, never replace live DB_ID during testing. For code rollback pause auto-publication and restore known-good deployment version.
**Alternatives:** Reset live data; assume GitHub is a database backup.
**Consequences:** A code rollback cannot reverse data writes. Backup copy and key-table match verified 2026-12-09; complete restore not yet exercised. Reconcile changes after backup time.

## ADR-013 — Team Lead and scoped access (proposed)
**Context:** Team-level delegation may be needed as team expands.
**Proposal:** Define scope by reporting line/workstream; explicit backend authorization on list and detail RPCs, comments, documents, reports, exports, commitments, notifications and mutations. Define scope changes and historical visibility.
**Alternatives:** Continue current shared visibility; migrate to a backend supporting row-level policies.
**Consequences:** Significant security and regression work. Do not implement by hiding UI menus or treating profile metadata as permission. Requires approved scope, tests and identity validation. Until then only existing roles are supported.

## ADR-014 — Recorded review period discovery
**Status:** Accepted; automated checks and staging publication verified at 1eba276 (runs 48264522774 / 48264522850).
**Context:** A new calendar month may have no snapshots while earlier periods contain useful operational data. Sharing one month selection across calendar and PMS views can also change the review period unintentionally.
**Decision:** Expose recorded PMS months from the server. On first entry, prefer the current period if populated, otherwise select the latest recorded month. Preserve explicit choices and separate calendar state. Recheck administrator authority and protected target roles under the account-mutation lock.
**Consequences:** Existing records become easier to find without silently changing their dates; explicitly selected empty periods remain available for data entry. The account guard reduces privilege-change races but does not establish transactional or row-level authorization across every RPC.

## ADR-015 — Reauthorize writes under shared lock
**Context:** A role, owner or eligibility check can become outdated between initial authorization and lock acquisition.
**Decision:** Retain early checks but reauthorize mutations within the shared script lock, revalidate target eligibility for assignments/attachments and require an authorized owner for new commitments. Existing roles and shared-read behavior remain unchanged.
**Alternatives:** Rely on initial request authorization or UI restrictions.
**Consequences:** Reduces stale-privilege writes through application RPCs; does not make Sheets transactional or govern direct spreadsheet edits. See [access control audit](docs/ACCESS_CONTROL.md). Automated tests passed at dbb6ded; matching-code staging publication succeeded at 2d742a0 (run 48268832228).

## ADR-016 — Scoped Team Lead and board-first project extensions
**Status:** Current implementation verified in staging at b4122ae on 2026-12-10 (47 backend and 33 browser tests; runs 48497857680 / 48497857529). Records the existing source implementation, not retrospective owner approval for broader delegation.
**Context:** Project-centric work and reporting-line access were added after ADR-013.
**Decision:** Team Lead reads own and active direct-report Member/Lead parent tasks and edits scoped tasks. Creation, assignment, deadline revisions, project transfer and global PMS/admin operations remain restricted. Members/Viewers retain shared task reads. Separately assigned subtasks allow authorized work without exposing a restricted parent title/ID. Project phases, prerequisites, typed columns, personal views, advisory rules and manual order are stored in optional linked tables; base Tasks remains the shared register. Board-first navigation and scope-aware refresh preserve usability without bypassing server checks. Manifest fixes staging to owner-only (MYSELF, USER_DEPLOYING).
**Consequences:** Existing roles/data remain compatible; scoped Team Lead does not create full workspace-wide confidentiality. Further delegation, Member/Viewer visibility, commitment transfers and deadline approvals require a defined policy and regression tests. Optional tables, version checks and nontransactional Sheets writes require recovery/scale validation. Live authenticated acceptance is separate. See SSOT and docs/USER-GUIDE-AND-UAT.md.

## Change procedure
Use [agent.md](agent.md) to track open architecture work and handovers. Add a new numbered ADR for material architecture changes; mark superseded decisions with links rather than silently rewriting their history. Update SSOT, tests and deployment runbook accordingly.
