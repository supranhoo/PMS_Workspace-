# Access control audit and Team Lead design
Date: 2026-12-09 | P0-002 audit / P0-001 proposed contract

## Historical authorization at 2026-12-09 (superseded for Team Lead)
All active Admin, Member and Viewer accounts have shared read access to team data; this is not row-level confidentiality. Owner is the protected Admin configured in ADMIN_EMAIL. Unknown, inactive and unavailable active identity are rejected. Google deployment restrictions remain separate from app roles.

## RPC inventory
| Category | Public server entry points | Current guard |
|---|---|---|
| Page and shared reads | doGet, listTasks, dailyReview, operations, workflowBoard, workloadReport, commitments, timelineData | Active allowlisted identity |
| Task detail reads | taskDetails, taskAttachments, taskHistory | Active identity and existing task |
| Task changes | saveTask, moveTask, changeSubtask, addAttachment | Admin or assigned Member; version checks for task changes; owner-only fields require Admin |
| Shared collaboration | addComment, saveCompliance | Admin or Member; no Viewer write |
| Commitments | updateCommitment | Admin or recorded commitment owner (Member); cancellation Admin only |
| Admin task/workflow/operations writes | bulkAssignTasks, bulkUpdateTasks, createWorkflow, createCommitment, recordDecision, saveSnapshot, saveOrgKpi, importTasks | Admin |
| Admin account/profile writes | saveTeamUser, deactivateUser, saveUserProfile | Admin, protected owner/privileged account checks |
| Admin config writes | addWorkstream, saveTemplate, saveEscalationSettings | Admin |
| Admin reads and exports | listTeamUsers, userDirectory, adminProfiles, adminAuditLog, rolePolicy, workspaceConfig, managementReport, reportCsv, reminderPreview, escalationPreview, notificationSettings | Admin |
| Owner initialization | initializeWorkspace | Both active and effective identities match ADMIN_EMAIL; schema creation/migration only |
| Internal helpers/triggers | Functions ending in underscore, including sendDailyReminders_ and configureReminderTrigger_ | Not directly callable through google.script.run; trigger remains owner opt-in |

## P0-002 audit findings and remediation
- Actor or assignment eligibility must be current when a mutating request obtains the shared script lock. Reauthorization inside locks added to task save, bulk changes, operational upsert, create workflow, import, create/update commitment, workstream creation, attachment, profile and escalation settings. Existing comment/subtask/review mutations already check access within the lock. User role/deactivation already recheck under lock.
- New commitments must have an authorized Admin or Member owner. Existing commitment records are not silently rewritten.
- Synthetic tests now exercise direct privileged RPC calls by non-admin, inactive/unknown/blank identities, cross-owner task writes, Viewer write denial, actor downgrade while waiting and changed target eligibility. Evidence: code b8eb026; tests dbb6ded. CI/deployment verification is tracked in agent.md.
- Residual risk: shared reads are intentional today; changing task ownership does not automatically reassign historical/open commitments. Define transfer behavior before scoped roles. Reads are not a database transaction; direct spreadsheet edits bypass application guards. Full live authentication, test account validation and production acceptance remain pending. No change to deployment sharing or user access made in this audit.

## P0-001 original proposed Team Lead contract (broader delegation not approved)
The high-level role matrix has been accepted for development planning. The following conservative defaults are a proposal, not implemented behavior:
- Scope: own tasks plus tasks currently assigned to active direct-report Members explicitly linked to the Team Lead in the reporting hierarchy. No transitive reporting, workstream-based implicit grants, unassigned queue or cross-team history. A missing or invalid scope denies delegated access. Admin retains global view.
- Team Lead can create tasks only assigned to themselves or eligible direct reports, assign/reassign between those eligible accounts, update in-scope task status, subtasks, comments and private document references. No role/account management, imports, template changes, notification configuration, global audit/export or direct deadline revision. Request Admin approval for deadline changes; approval workflow design remains open.
- Team Lead reports/overview/calendar/timeline/workload use the same scoped task set. Global operational summaries and unrelated teams' data remain inaccessible unless separately authorized. Commitment access must follow a defined explicit scope and reassignment policy.
- Existing Member/Viewer shared-read behavior is unchanged unless owner approves a separate visibility migration. A Lead-only scoped role does not establish confidentiality if a user with Member access can still read everything. Owner must decide whether to migrate Members and Viewers to own/team-only access; the high-level design suggests own-task visibility for Members but did not define Viewer policy.
- Scope checks apply to all server entry points, direct IDs, child records, aggregate/report rows, exports, comments, task history, notifications and side effects. No sensitive information in denied responses. All relevant reads and writes must use central policy and fail closed.
- Before implementation: decide direct vs transitive scope, Member/Viewer migration, historical visibility, commitment ownership, deadline approval workflow, scope changes and operation dashboards. Define tests for each permission and ensure UI reflects server policy. Do not auto-promote existing accounts or grant permissions through profile edits.

## Current verified source — 2026-12-10
Baseline b4122ae: 47 backend and 33 browser scenarios passed; staging publication 48497857529 succeeded. See SSOT section 10 and ADR-016. Admin/Member/Viewer retain shared reads; Team Lead reads own and active direct-report Member/Lead parent tasks and edits scoped tasks. Admin-only creation, reassignment, deadlines, phases, dependencies, board configuration and manual ordering remain in place. Assigned subtasks are separately authorized and restricted parent details are redacted. Personal saved views are allowed; project rule previews are advisory. Global PMS operations and admin routes are denied to Team Lead. Project configuration metadata remains broadly visible. The original proposal above is retained as history; it is not the current permission matrix. Further delegation, full Member/Viewer confidentiality, commitment transfers and live multi-user verification remain pending.
