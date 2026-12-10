# Agent handover — PMS Workspace
Last updated: 2026-12-10 | Release: v2.x staging | Time zone: Asia/Kolkata

## 1. Read this first
This is the living development journal, active backlog and restart point for any coding agent working on this repository. You must be able to resume from Git alone, without relying on previous chat history. It is not the product specification or the runtime HR database.

Read in this order:
1. This file: current checkpoint, next action, open risks and handover rules.
2. [SSOT.md](SSOT.md): authoritative implemented functional specification, access model, formulas and data schema.
3. [ADR.md](ADR.md): architecture decisions, alternatives and proposed changes.
4. [README.md](README.md): setup and feature overview.
5. [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): staging, acceptance, recovery and production gates.
6. Inspect actual source and tests before changing behavior; check git status, current branch, latest commits and CI/deployment evidence. If documents and code differ, record the discrepancy here and resolve it; do not silently assume either is correct.

## 2. Project checkpoint
| Item | Current known state |
|---|---|
| Repository | supranhoo/PMS_Workspace- |
| Active branch | feature/team-workflows |
| Review | [Draft PR #1](https://github.com/supranhoo/PMS_Workspace-/pull/1); not a production release |
| Stack | Google Apps Script V8, vanilla HTML/CSS/JS, private Google Sheets, CLASP, GitHub Actions |
| Latest verified application baseline | b4122ae8dae4ef0f33fe7e97de5c3fb18f6bf610 (2026-12-10) |
| Automated backend/integration tests | 47 passed, 0 failed |
| Automated desktop/mobile Chromium scenarios | 33 passed, 0 failed |
| CI evidence | [Checks 48497857680](https://github.com/supranhoo/PMS_Workspace-/actions/runs/48497857680) |
| Deployment evidence | [Staging 48497857529](https://github.com/supranhoo/PMS_Workspace-/actions/runs/48497857529), successful publish step |
| Live authenticated acceptance | Not verified |
| Data recovery | Private backup created and owner-only access confirmed; key table values matched; isolated restore drill pending |
| Production release | Not approved |

The baseline is the latest verified application commit, not necessarily current HEAD after documentation edits. Recheck before working. Automated browser tests run the actual HTML with synthetic RPC responses; they do not authenticate to Google or validate live writes. A successful CLASP publish does not prove live application acceptance.

**Active implementation task:** P0-009 release recovery and documentation reconciliation — DONE for staging scope. Fix b4122ae passed 47 backend and 33 Chromium scenarios; publication succeeded. Current board and Team Lead functionality transferred to SSOT section 10, ADR-016 and README. Next: authenticated UAT, privacy/scope confirmation and isolated restore drill; do not duplicate existing board or role functionality.

## 3. Where to work
| Path | Responsibility |
|---|---|
| src/Code.gs | Schema, authorization, Google Sheets storage, server RPCs, business rules |
| src/Index.html | UI, navigation, renderers and google.script.run calls |
| src/appsscript.json | V8 runtime, Asia/Kolkata time zone |
| tests/smoke.test.mjs | Node VM backend and simulated spreadsheet lifecycle tests |
| tests/browser.test.mjs | Playwright browser checks using synthetic records |
| .github/workflows/check.yml | Backend and browser CI |
| .github/workflows/apps-script-staging.yml | Staging checks, CLASP push and publication |
| SSOT.md / ADR.md / README.md / docs/DEPLOYMENT.md | Permanent project documentation |
| agent.md | Active development backlog, test evidence, decisions awaiting approval, next-agent checkpoint |
| AGENTS.md | Agent discovery pointer to this file |

Core server entry points: auth_, admin_, listTasks, taskAccess_, saveTask, moveTask, bulkAssignTasks, bulkUpdateTasks, taskDetails, changeSubtask, addComment, taskAttachments, taskHistory, dailyReview, commitments, workflowBoard, timelineData, workloadReport, managementReport, reportCsv, operations, saveSnapshot, saveOrgKpi, saveCompliance, userDirectory, saveTeamUser, deactivateUser, saveUserProfile, rolePolicy, adminAuditLog. Read code for complete contracts. Check all data access paths before permission changes, including callbacks, exports and indirect ID-based lookups.

Database is a separate private spreadsheet resolved through DB_ID, not the GitHub repository. Existing live data must be preserved. There are 16 base schema tables plus optional profile/visit and project/board tables; see SSOT section 10. The SSOT contains their exact definitions. A developer without runtime access can still implement and test with synthetic fixtures.

## 4. Progress index (already documented in SSOT)
This concise index is for orientation, not a second specification. Completed items are already transferred to SSOT; avoid reopening unless a reproducible defect is found.

| Area | Stage | Handover |
|---|---|---|
| Base workspace and private storage | Staging verified | Initialization, migrations, task register, allowlist, activity |
| Enterprise UI / My Workspace | Staging verified | Grouped navigation, overview, list, Kanban, filters, drawer |
| Task lifecycle | Staging verified | Subtasks, comments, document links, history, revisions, bulk actions |
| Daily review and commitments | Staging verified | Due/blocked attention, decisions, dated commitments |
| PMS review | Staging verified | Manual snapshots, stage totals, reconciliation, recorded-month fallback |
| Org KPI and compliance | Staging verified | Progress, owner filters, current-date checklist and Monday check |
| Workflow trackers | Staging verified | New Joiner KRA, KRA Mapping, LMS, Policies; configurable templates |
| Project views and reporting | Staging verified | PMS App, CRM, workload, calendar, timeline, admin reports, CSV |
| Admin users and profiles | Staging verified | Admin/member/viewer, protected owner, profile validation, last visit, audit |
| CI / staging publication | Staging verified | Smoke + browser gate, Ubuntu 24.04, Node 22, stable owner-only web app deployment |
| Project-board extensions | Staging verified | Phases, dependencies, assignable subtasks, columns, views, templates, rules, manual order, stable refresh |
| Team Lead scope | Staging verified | Own/direct-report parent tasks; scoped edits; no creation/assignment/deadline revision; live UAT pending |
| Backup copy | Partially verified | Private copy and key tables matched; restore drill remains open |
| Reminder service | Opt-in implemented | Delivery, quotas and trigger behavior require authorized live testing |

Staging verified means baseline automated tests and publication succeeded, not that every feature has passed authenticated UAT.

## 5. Active backlog
Priority: P0 = production/safety gate; P1 = approved redesign completion or quality improvement; P2 = later enhancement requiring prioritization. Status vocabulary: OPEN, IN_PROGRESS, BLOCKED, AWAITING_APPROVAL, READY_FOR_TEST, VERIFIED_STAGING, DONE. DONE items leave the active table after transfer to SSOT and permanent supporting docs.

| ID | Priority | Work item | Status | Dependency / next action |
|---|---|---|---|---|
| P0-001 | P0 | Team Lead scope confirmation | AWAITING_APPROVAL | Later source implements a conservative direct-report scope. Confirm Member/Viewer shared reads, delegated creation/assignment/deadline approvals, commitment transfers and historical visibility before expanding permissions. |
| P0-004 | P0 | Authenticated multi-user access validation | BLOCKED | Owner-controlled test Google accounts and approved staging access required. Confirm active identity, including cross-domain where intended. |
| P0-005 | P0 | Live functional acceptance | BLOCKED | Authenticated access and safe test data; follow deployment runbook, record evidence without HR data. |
| P0-006 | P0 | Isolated database restore drill | OPEN | Owner approval for isolated test project/copy; compare schema and records, test writes only against isolated copy. Never change live DB_ID. |
| P0-007 | P0 | Corporate privacy and repository governance | AWAITING_APPROVAL | Confirm current repo visibility, corporate account/storage approval, trusted collaborators and workflow/secret protection. Owner decides changes. |
| P0-008 | P0 | Production approval and release | BLOCKED | All production gates closed or explicitly accepted by owner; no automatic merge or widened sharing. |
| P1-001 | P1 | Full browser regression coverage | OPEN | Extend tests to viewer, workflow create/edit, bulk updates, admin profile/save, reports/export, retry, calendar, stale RPC and keyboard paths using synthetic data. |
| P1-002 | P1 | Responsive/accessibility audit | OPEN | Check 360/390/768/1024/1440px, focus order, keyboard drawer, labels, contrast, status text and horizontal overflow. |
| P1-003 | P1 | Performance and frontend maintainability | OPEN | Measure load/render/RPC behavior with synthetic 100/500/1000 task fixtures; target avoid repeated reads and stale render; split/refactor only with regression tests and deployment compatibility. |
| P1-004 | P1 | Imported data-quality cleanup | BLOCKED | Owner confirms identities, due dates and reconciliation; present queues, no inferred HR values or auto-granted permissions. |
| P1-005 | P1 | Reminder/notification acceptance | BLOCKED | Explicit owner opt-in and safe recipient/test environment required. Keep sending disabled otherwise. |
| P2-001 | P2 | Native XLSX/PDF exports, binary uploads, external PMS integration, immutable appraisal history | AWAITING_APPROVAL | Outside current release; separate requirements and ADR before implementation. |

### Acceptance detail for the next task: P0-001 / P0-002
Current authorization retains shared-read for active Admin/Member/Viewer; Team Lead has own/direct-report scoped editing and separately assigned subtask access. Only Admin manages assignments and deadlines. Viewer cannot write task execution data (personal view preferences are allowed). Do not mistake workstream labels or reporting hierarchy for existing access scope. Broader Team Lead delegation must be explicitly approved: decide whether direct reports or transitive reports, workstream intersection or union, unassigned queues, historical/reassigned records, delegation rights, deadline changes, operations dashboards, comments/documents, commitments, notifications and reports. Default deny unknown scope. Enumerate every read and write endpoint, including list aggregation, ID lookup, exports, audit, calendar/timeline, direct RPC and side-effect methods. Define non-disclosure expectations for errors. Test cross-team access, stale privilege changes, disabled users, owner protection and unexpected/missing scope. A UI-only role is unacceptable. Preserve Admin behavior and existing schema migration compatibility. Update ADR-013 and SSOT only when policy is implemented and verified; do not claim it is live before tests.

### Acceptance detail for quality and recovery
- Browser tests: assert actual visible behavior and console/page errors, not just syntax. Never pass real database records to CI.
- Live UAT: verify counts against private source; task and bulk lifecycle, required audit reasons, task ownership, milestone guards, report period/CSV, PMS month fallback, profile and role boundaries. Capture only pass/fail and synthetic IDs in public docs.
- Restore: private backup verified separately; provision isolated project and database copy, confirm identities and schema, compare checksums/row content where authorized, exercise synthetic writes, prove original remains untouched.
- Release: confirm latest commit's CI and publication steps, record source SHA/run URLs, inspect live UI if authorized, obtain owner signoff. No claim of production readiness based solely on passing CI.

## 6. Known risks and guardrails
- Personal-account / cross-domain Google identity may be unavailable in Apps Script execute-as-owner. Fail closed using active-user identity; never use effective user to impersonate caller. Do not enable anonymous access or loosen deployment permissions without explicit approval.
- GitHub visibility and secret governance must be checked before production. Keep operational data, private identities, database IDs, backup URLs and OAuth credentials out of commits, logs, screenshots and CI artifacts. Never request or print secret values. Do not change repository sharing or permissions without owner approval.
- Sheets is not transactional; validation and script locks reduce errors but cannot guarantee rollback of partially written rows/audits. Preserve records and reconcile failures. No automatic reinitialization.
- Member/Viewer reads remain shared. Team Lead task access is scoped, but project configuration metadata is broadly visible; broader confidentiality needs approved policy and tests.
- Imported owners, dates, creation/closure evidence and PMS totals may be incomplete or inconsistent; do not fabricate corrections. Historical reports use current ownership/status and available evidence, not immutable appraisal history.
- New optional tables are lazy-created; migration must preserve older databases. Test schema changes in fixtures and isolated copy first.
- Apps Script library documentation URL is not the web app. The correct existing deployment uses /macros/s/.../exec; obtain it from authorized deployment settings, not guessed links. Preserve deployment ID.
- Reminders are opt-in; do not send email, create live test accounts, expose private storage, run destructive writes, merge to main, rotate credentials or publish a production release unless authorized.
- GitHub Actions pushes on feature/team-workflows can publish staging automatically after gates pass. Before changing code, understand that branch writes may deploy; use an isolated working branch for risky work and review before staging integration.

## 7. Standard agent execution loop
1. Read documents, inspect git status/log/diff and verify latest CI/deployment. Do not overwrite other changes; use current SHA for updates.
2. Select highest-priority unblocked work item within user authorization. Set it IN_PROGRESS, record claim date, owner/agent label, base SHA, expected scope and acceptance criteria. If another agent has claimed it, coordinate rather than duplicate.
3. Inspect exact relevant functions, schema and tests; make minimal compatible change. Record material decisions in ADR or proposed ADR, and avoid expanding scope.
4. Implement tests for normal, edge, failure and permission cases. Run both test suites locally or in CI:

       node --test tests/smoke.test.mjs
       npm install --no-save --package-lock=false playwright@1.51.1
       npx playwright install chromium
       node --test tests/browser.test.mjs

   On CI use Node 22 and Ubuntu 24.04 with Chromium dependencies. Never disable checks to force publication. Failed tests remain open, with root cause and next step. Use only synthetic data.
5. Update agent.md at every meaningful checkpoint with changes, files, commits, test results, blockers, exact next step and verification level. Do not label queued/running/cancelled jobs as successful.
6. For accepted implemented behavior, update SSOT (rules/schema/feature state), ADR (decision), README (user-facing/setup), and DEPLOYMENT (release/recovery changes) as applicable. If deployment is still pending, mark that explicitly.
7. When acceptance criteria are satisfied, move stable functional knowledge to SSOT, link test/commit evidence, and close/remove item from active backlog. Keep a short transfer ledger below rather than duplicating full completed requirements. Production gates are separate; code implemented in staging may be recorded in SSOT as staging while live acceptance stays open.
8. End session with an exact continuation checkpoint and clean or explicitly described working state. If blocked, record why and what access/approval is needed; pick another safe unblocked item if authorized.

## 8. Definition of done and transfer rules
A task is DONE only for its defined scope: implementation committed, required tests pass, necessary verification evidence recorded, docs updated, and no unresolved acceptance blocker. For features requiring staging publication, verify the publish step for the matching source revision; for live/production tasks, require actual authenticated/owner acceptance. Do not move proposed or partially implemented behavior into SSOT as completed. SSOT can document known current behavior and limitations while related follow-up tasks remain in agent.md. ADR retains architecture history and proposed status; never silently rewrite a historical decision. Git history preserves closed-item detail.

Transfer ledger (short, append-only):
| Date | Work moved to SSOT | Evidence / result |
|---|---|---|
| 2026-12-09 | v2.0 functional inventory, schemas, permissions, metrics and release boundaries | SSOT created 325abef; ADR created e806a70; README 5856b65 |
| 2026-12-09 | Recorded-month fallback, separate calendar/review state, locked account checks | Code 0648d1d / a95537e; tests 374e1c1 / d4246f4; docs 1eba276; CI 48264522774 and deployment 48264522850 succeeded |

| 2026-12-09 | P0-002 write-lock authorization and commitment owner validation | b8eb026 / dbb6ded; 27 backend and two browser passed; staging 48268832228 succeeded; live UAT separate |

| 2026-12-10 | P0-009 release recovery and newer Team Lead/project board baseline | b4122ae; 47 backend and 33 browser passed; staging 48497857529; SSOT section 10 / ADR-016; live UAT remains open |

## 9. Session handover template
Copy and fill only factual information; keep the newest entry first and archive older completed details through the transfer ledger/Git history.

    Date:
    Agent / owner:
    Task ID and status:
    Starting commit / branch:
    Current commit / branch:
    Objective and acceptance criteria:
    Files changed:
    What is complete:
    What is not complete:
    Tests run / result / evidence links:
    Deployment status / evidence:
    Data impact / migration:
    Decisions / ADR:
    Blockers or required approvals:
    Next exact action:
    SSOT / ADR / README transfer status:

### Latest session checkpoint — 2026-12-10 (release recovery completed)
- Start 6985ec883eaa6b7cfcc46978022a4fe6c6e8ff29. CI 48483241753: backend 47/47, browser 32/33; failed test `direct add subtask and column controls are discoverable from the main board` timed out at the picker select label. Staging 48483241664 failed; no bypass.
- Fix b4122ae: explicit accessible label on project selector and dialog. No changes to data, roles, project schemas, CI gates or credentials.
- Current source includes Team Lead, board-first project groups, phases, dependencies, assignable/versioned subtasks, custom columns, saved personal views, project templates, advisory rules, manual ordering, profile photos, scoped refresh and onboarding/performance tools. docs/USER-GUIDE-AND-UAT.md and docs/DEPLOYMENT.md describe newer behavior; SSOT/ADR/README still have outdated December 9 scope assertions. Reconcile after reading exact source and matching CI. Existing Member/Viewer shared read remains; Team Lead is not allowed to create/assign/change deadlines. No claim of approved expanded delegation.
- Verified 47/47 backend and 33/33 browser tests (48497857680) and successful staging publish (48497857529) at b4122ae. Transferred current verified functionality to SSOT (721d254), ADR-016 (e159aa7), README (f97f7eb) and access control (8260c02). Next action: authenticated UAT and isolated recovery, or extend synthetic authorization/quality coverage if no runtime access. Confirm broader role visibility/delegation and commitment-transfer policy before expanding access. No production approval.

### Prior session checkpoint — 2026-12-09 (v2.1 authorization audit)
- Task: P0-002; starting SHA 527b69cb; backend b8eb026; tests dbb6ded; audit doc 2d742a0.
- Implemented locked reauthorization and target eligibility checks; existing roles unchanged. New commitments require eligible owner. No live data edits or access changes.
- Verified CI: [48268655289](https://github.com/supranhoo/PMS_Workspace-/actions/runs/48268655289), 27 backend tests and two browser scenarios passed. The test commit's deploy was superseded; matching-code staging [48268832228](https://github.com/supranhoo/PMS_Workspace-/actions/runs/48268832228) completed successfully at 2d742a0.
- Next exact action: P0-002 code audit closed and evidence transferred. Confirm detailed scope in docs/ACCESS_CONTROL.md before P0-003; no automatic role grants. Live UAT remains separate.
- SSOT/ADR/README updated with code-level status and limitations; transfer ledger updated with verified staging evidence.

### Prior session checkpoint — 2026-12-09
- Objective: create durable cross-agent handover and transfer rules; do not modify application behavior.
- Starting baseline: 1eba276d19a27efaf3b66eda6ded3e06a0e91ec3; feature/team-workflows.
- Verified: 22 backend tests, 2 Chromium scenarios, staging publication successful. Private backup copy and key table verification were completed previously; full restore still pending.
- Next exact action: re-read ADR-013 and audit server endpoints for role/scope coverage (P0-001/P0-002). Draft and request approval for Team Lead scope before implementing it. Continue safe regression coverage meanwhile.
- Blockers: authenticated live Google access and production approval are not established. No application code, data, accounts or sharing changes are required for this documentation session.
