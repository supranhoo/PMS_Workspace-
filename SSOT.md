# PMS Workspace — Single Source of Truth (SSOT)
Version: 2.0 staging | Updated: 2026-12-09 | Time zone: Asia/Kolkata

## 1. Purpose and boundaries
Internal PMS team work management: a shared task register, daily review, structured milestones, operational tracking, administrative controls and management reporting. This is not a replacement for the enterprise PMS/HRMS or an employee appraisal engine. External integrations are not implemented; operational counts are entered manually.

## 2. Current release baseline
- Source of truth for implementation: src/Code.gs, src/Index.html, src/appsscript.json, and tests/.
- Active development: feature/team-workflows; reviewed integration via PR #1. Staging is not production approval.
- Verified baseline: commit 2d742a0; [Workspace checks](https://github.com/supranhoo/PMS_Workspace-/actions/runs/48268832042) and [staging publication](https://github.com/supranhoo/PMS_Workspace-/actions/runs/48268832228) succeeded, including 27 backend/integration tests and two synthetic Chromium browser scenarios.
- Live database exists, has imported operational records, and a separate owner-only backup was created and checked on 2026-12-09. Key table contents matched; full restore drill pending. Do not store private dataset counts, names, identities, links, or backup identifiers in public source control.
- Actual Google authentication across intended accounts, live RPC/Sheets writes, complete accessibility, performance and acceptance testing are outstanding.

## 3. Architecture and sources of record
Browser (HTML/CSS/vanilla JS) -> google.script.run -> Apps Script V8 server -> private Google Sheets via DB_ID script property. GitHub is the source-code repository only; Sheets is the runtime system of record. ADMIN_EMAIL identifies the protected project owner. No passwords are managed by this application. See [ADR](ADR.md) and [deployment procedure](docs/DEPLOYMENT.md).

## 4. Functional inventory
| Area | Implemented behavior | Release status |
|---|---|---|
| Overview | Counts, workstream distribution, attention queues and KPI summary | Staging |
| My Workspace / Team Board | Search, owner/workstream/status/priority/attention filters, sortable paginated table, Kanban, task drawer | Staging |
| Task lifecycle | Create/update, assignment, subtasks, comments, private Drive links, history, due revisions | Staging |
| Bulk actions | Admin assignment, status and deadline update, up to 100 selected open tasks | Staging |
| Daily review and commitments | Attention list, dated decisions, commitments, completion and cancellation | Staging |
| PMS review | Month selector, latest two snapshots, stage comparison, approval rate and reconciliation warning | Staging |
| Org KPI | Owner-level mapped/propagated/pending counts and progress; not month-specific | Staging |
| Compliance | Current India-date checklist, evidence/blockers, Monday weekly check | Staging |
| Structured trackers | New Joiner KRA, KRA Mapping, Policy Management, LMS Development; milestone progress, filters and pagination | Staging |
| Project views | PMS Application, Recruitment CRM, calendar, timeline, custom workflows | Staging |
| Reporting | Team workload; admin delivery, ageing, commitments, CSV report export | Staging |
| Administration | Accounts, profiles, hierarchy validation, role reference, visits, audit log, workstreams/templates, private CSV import | Staging |
| Notifications | Configurable escalation/reminder preview; sending requires owner opt-in and installed trigger | Opt-in only |
| Team Lead | Scoped access and delegation | Not implemented |

## 5. Task rules and taxonomy
Default workstreams: PMS Monthly Operations; New Joiner KRA; KRA Mapping; PMS Application; Recruitment CRM; LMS Development; Policy Management; Organizational KPI; Daily PMS Compliance; General Tasks. Admin can add workstreams and configure templates for future workflows.
Statuses: Backlog, To Do, In Progress, Waiting, Blocked, Under Review, Testing, Rework, Completed, Cancelled.
Priorities: Critical, High, Medium, Low. Completed and Cancelled are closed for open counts and bulk actions.
- New active tasks require due date and next action; existing incomplete imported data can retain missing fields in ordinary edits. Waiting/Blocked require a dependency.
- New assignment uses an authorized Admin/Member or blank; existing legacy owner may be preserved. Unverified source ownership is not authorization.
- Admin-only assignment and due revisions. Original due retained after first populated deadline; revision reason mandatory. Member can update own task only. Structured workflow type is fixed. Completion requires all existing subtasks Done.
- Version checks reject stale task updates. Script locks serialize key writes. Bulk changes validate selection before writes, but Sheets is not a transactional database: mid-write failure may leave partial changes.
- Formula-like leading characters are rejected in validated free-text input; render text with textContent. Audit records are operational history, not tamper-proof evidence.

## 6. Role and identity policy
| Capability | Project owner | Admin | Member | Viewer |
|---|---|---|---|---|
| Read authorized team records | Yes | Yes | Yes | Yes |
| Edit own task / owned subtasks | Yes | Yes | Yes | No |
| Edit others' tasks / assign / revise due | Yes | Yes | No | No |
| Comment and record compliance | Yes | Yes | Yes | No |
| Manage member/viewer accounts | Yes | Yes | No | No |
| Manage administrator accounts | Yes | No | No | No |
| Reports, import, configuration, audit | Yes | Yes | No | No |

Owner is an Admin designated by ADMIN_EMAIL, not a separate stored role. Inactive, unknown or blank active-user identity is denied. All active roles can read shared team data; reporting hierarchy and assigned workstreams are informational, not access restrictions. No Team Lead role or row-level read scoping. Account mutations recheck administrator authority and protected target role under the script lock. The v2.1 security patch also rechecks current permissions and assignment eligibility under the write lock in task, bulk, workflow, attachment, operational, commitment, profile, import and configuration mutations. New commitments require an active Admin/Member owner. See [access control audit](docs/ACCESS_CONTROL.md). Code b8eb026 and regression tests dbb6ded passed automated checks (27 backend, two Chromium scenarios; run 48268655289); matching-code staging publication succeeded (run 48268832228 at 2d742a0). Shared-read permissions are unchanged. Account role change must not downgrade/deactivate protected owner or self; open work must be resolved before deactivation or Viewer transition. User_Profiles stores name, code, official email, designation, department, manager and workstreams; duplicate nonblank codes and hierarchy cycles rejected. User_Visits is best-effort last authenticated app visit, not Google login history.

## 7. Data dictionary
Tasks: id, title, stream, owner, priority, status, originalDue, due, blocker, nextAction, updated, version.
Users: email, role. Activity: timestamp, actor, taskId, action, detail (JSON).
| Sheet | Purpose / key |
|---|---|
| Subtasks | id, taskId, title, status, updated, actor |
| Comments | id, taskId, timestamp, author, comment |
| Daily_Review | id, date, taskId, decision, actor, timestamp |
| Workflow_Meta | taskId, reference, department, startDate, updated |
| PMS_Snapshot | month, date, counts JSON, reportedTotal, actor, updated |
| Org_KPI | owner, mapped, propagated, actor, updated |
| Compliance_Log | date, check, status, evidence, actor, updated |
| Commitments | id, date, taskId, owner, description, status, actor, updated |
| Attachments | id, taskId, label, url, actor, timestamp |
| Import_Log | key, taskId, actor, timestamp |
| Notification_Log | date, recipient, state, timestamp, detail |
| Workstream_Config | name, created, actor |
| Template_Config | stream, steps JSON, updated, actor |
| User_Profiles (lazy) | email, name, employeeCode, officialEmail, designation, department, manager, workstreams JSON, updated, actor |
| User_Visits (lazy) | email, lastVisit |

16 base sheets created idempotently, plus two optional sheets when profiles/visits are first saved. Never delete DB_ID to upgrade. Keys are application-enforced, not relational constraints. Private CSV import: key,title,stream,owner,priority,status,due,blocker,nextAction; up to 200 rows; validate before commit and skip logged keys.

## 8. Operational formulas
PMS stages in order: KRA Set, Self, Manager Check, Skip Level Manager Check, HR-PMS, Auditor, Management, Approved. Snapshot discrepancy = reported total - sum(stage counts); stage delta = latest - previous; approval rate = Approved / reported total. Snapshots are latest two recorded dates for selected month, not necessarily consecutive. On initial review entry, an empty current period falls back to the latest recorded month; explicit period choices persist independently of calendar navigation. Legacy undated snapshots are displayed as source date unknown.
Org pending = mapped - propagated; rate = propagated / mapped. Nonnegative integer counts; propagated cannot exceed mapped. Zero denominator has no meaningful rate.
Compliance: nine daily checks (weightage, employee mapping, workflow mapping, backup, retention, inactive employee, inactive manager, designation/grade, new joiner downline); weekly Org KPI owner mapping on Mondays. Pending/Done/Blocked; Done/Blocked need evidence.
Management report: current task owner/status; original deadline cohort in selected period, cancelled excluded; on-time = audited completion date <= original due. Unknown completion is separate. Open ageing uses recorded creation, not import date; missing creation is Unknown. Commitment adherence uses audited Done date <= commitment date. Zero denominator displayed as dash. These measures are not immutable historical employee ratings.

## 9. Release and privacy
CI: Node 22, Ubuntu 24.04, Playwright Chromium with synthetic data, backend VM mocks; smoke + browser gate before CLASP publication. Secrets CLASPRC_JSON and CLASP_JSON scoped to deploy step. Preserve existing web app deployment ID; no anonymous deployment; confirm active identity independently for each intended account. Reminder opt-in requires REMINDERS_ENABLED=true and owner-installed trigger; escalation default 3 days. Private backups stay outside GitHub.
Production gates: live authenticated UAT, role denial checks, mobile/accessibility/performance checks, backup restore drill on isolated staging, corporate data approval and owner signoff. Team Lead scope is future work. No binary upload, native XLSX/PDF export, external PMS integration or immutable appraisal history.

## 10. Document maintenance
Use [agent.md](agent.md) for active backlog, progress and cross-agent handover; completed work is transferred here with verification evidence. Update this SSOT when behavior, schema, formulas, access or release evidence changes. Record consequential architecture choices in ADR; README is onboarding/navigation, DEPLOYMENT is the runbook. Mark proposals and verification status explicitly. Never write private operational data or credentials into documentation.
