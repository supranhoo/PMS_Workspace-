# PMS Workspace — User guide and acceptance checklist

## Daily work: stay on the board
1. Sign in with the approved Google account. All tasks is the landing page, grouped by project.
2. Use the project list in the sidebar to open a specific board; My Workspace shows your own tasks and assigned subtasks.
3. Use Main table, Kanban, Calendar or Timeline as needed. Return to Main table for daily updates.
4. Use filters for owner, status, priority, overdue and other attention items. Use Clear to remove filters. Collapsed project groups can be expanded by their heading.
5. Click a task title to open its details, comments, history and supporting links. Expand its subtasks directly on the board using the chevron.
6. Update permitted fields directly on the board. A blocked/waiting status requires a blocker. Active tasks require a deadline and next action when applicable. Completing a parent task requires all subtasks to be done.
7. Administrators can add tasks inline using the project group's + Task control. Enter a title and optionally an owner, deadline and priority; the task starts in Backlog. Full details opens the full form.
8. Manual order enables reordering within the same project group when the table is unfiltered. Administrators can drag a handle to a row or focus a handle and press the Up/Down arrow keys. Manual order is distinct from column sorting and does not change a task's status, dates, owner or phase.
9. In a project board, Views saves personal filter and display configurations. Board settings contains phases, columns, rules and any structured workflow details. The attention rules are advisory and do not send messages or change records.
10. Refresh updates the board; expanded subtasks are restored in a scoped batch. If access is denied, the board is cleared and the user must retry after access has been resolved.

## Roles and responsibilities
- Admin: configure accounts, projects and ownership; create tasks; revise deadlines with a documented reason; configure phases, columns and prerequisites; perform approved bulk changes.
- Team Lead: view own tasks and active direct reports, and edit authorized tasks/subtasks. No unrestricted organization-wide PMS operations.
- Member: edit own parent tasks and assigned subtasks; access follows the configured workspace-wide read policy.
- Viewer: read-only task execution; personal view preferences may be saved.
- Protected owner: controls administrator access and deployment.

## Team onboarding checklist
- [ ] Approve the employee roster, Google login email, employee code, designation, department, role, reporting manager and workstream assignment.
- [ ] Verify every account is intended for corporate use; resolve differences between official email and Google login.
- [ ] Set direct reporting relationships and review the scope of each Team Lead.
- [ ] Review open task ownership, missing deadlines and overdue items using the administrator readiness tools and private task mapping export.
- [ ] Approve any assignment/revision before making live changes.
- [ ] Confirm the intended read permissions for Members and Viewers.
- [ ] Obtain corporate authorization for the data storage and identity architecture.

## Acceptance tests — real authenticated deployment
Use synthetic acceptance records in an isolated test environment. Do not alter business records merely to test functionality.

| Scenario | Expected result | Evidence |
|---|---|---|
| Admin sign-in | All Tasks visible; projects accessible directly | Record result |
| Inline creation | One Backlog task, selected project and exact optional fields | Record result |
| Inline status | Required fields enforced; correct persisted value | Record result |
| Deadline revision | Reason required; original deadline retained | Record result |
| Manual order | Reorder persists across refresh and another authorized session | Record result |
| Subtask expansion | Expanded subtasks restored after refresh; no unauthorized details | Record result |
| Concurrent edits | Stale task and board versions rejected | Record result |
| Team Lead | Own and direct report scope only; out-of-scope task denied | Record result |
| Member | Own task and authorized subtask edits only | Record result |
| Viewer | All execution writes rejected | Record result |
| Disabled account | Access denied; stale board cleared after refresh | Record result |
| Desktop/mobile | No page overflow; easy access to tasks and filters | Record result |
| Performance | Record median and slowest observed initial load, refresh and save times using real data | Record result |
| Recovery | Restore a private copy into isolated Apps Script project and verify read/write/reconciliation | Record result |
| Reminder settings | No outbound messages unless explicitly approved | Record result |

## Release and training
Run a short session covering the main board, filters, quick creation, editing, subtasks and daily review. Demonstrate administrator functions separately. Record defects and repeat acceptance tests after fixes. Keep owner-only staging access until corporate approval and Google identity verification are complete. Refer to DEPLOYMENT.md for rollback and recovery.

Automated tests simulate backend services and browser RPC responses. Passing them does not prove actual corporate Google sign-in, live spreadsheet performance, full recovery or production acceptance.


## Collect authenticated board performance evidence
Open the staging board in your approved Google account, refresh the board five times, then navigate to Workspace tools → Administration → User Management → Board performance evidence (this session). Expand the section and record the refresh median, slowest observation and accessible task count. The local observations measure the existing task-list RPC and synchronous UI update, not full-page navigation, browser paint, write latency or Google authentication. They are not uploaded or persisted, and disappear when the page is reloaded. Use the isolated recovery app for synthetic write timing; do not benchmark writes on real business tasks.

## Final sign-off
- Keep the staging deployment owner-only until authorized corporate account testing is arranged.
- Use the private task mapping CSV from User Management for proposed ownership and deadlines. Review imported source identities against the approved roster; do not assume a source email is an approved Google login.
- Confirm the role and direct manager for each account before applying changes.
- Record actual authenticated UAT and isolated application recovery evidence. Synthetic automated tests and matching backup spreadsheets do not replace these checks.
