# Deployment and release checklist

## Staging
- Work on feature/team-workflows. The GitHub Actions workflow runs backend tests and headless Chromium tests before publishing to the existing staging deployment.
- Keep the source repository private for corporate use; never commit employee data, credentials, database IDs or local CLASP configuration.
- Set ADMIN_EMAIL in Apps Script project settings. Run initializeWorkspace from the editor as the configured owner. It is idempotent; never delete DB_ID to upgrade an existing deployment.
- Keep the web app owner-only until the identity and corporate data policy checks below are passed.
- Use the /macros/s/.../exec URL, not the Apps Script library documentation link.
- Record each release commit and Apps Script version for rollback.

## Release acceptance
Automated browser tests run the actual HTML in Chromium with synthetic RPC responses. They do not authenticate to Google or test live spreadsheet writes. Backend tests simulate Apps Script services.

Verify manually in the authenticated staging deployment:
1. Overview counts agree with the private database.
2. Task filtering, creation, editing, comments and milestone closure work.
3. Bulk assignment, deadline revision and status updates enforce task version checks and audit reasons.
4. November PMS snapshots, reconciliation differences and organizational KPI totals appear correctly.
5. Workflow trackers, calendar, timeline and report export work.
6. Administrator account creation, profile editing, deactivation and audit log work.
7. Member cannot edit another user's task or manage accounts; Viewer cannot write; unauthorized and inactive accounts are denied. Verify Team Lead can edit a direct report task, cannot access an outside task by ID, cannot access an indirect report or global operations, and loses access when the direct report's manager is changed.
8. Test with each intended Google identity, including cross-domain accounts. Never fall back to effective-user identity for authorization. If active email is blank, keep the deployment restricted and resolve authentication architecture.
9. Confirm desktop and mobile layout, keyboard navigation, error feedback and retry behavior.
10. Confirm reminder settings remain disabled unless explicitly authorized.

## Backup and recovery
- Before production rollout, make a private copy of the current database spreadsheet using its owner account. Keep its sharing restricted and record the backup time.
- Check the copied Tasks, Users, Activity, Import_Log, Subtasks, Comments, Workflow_Meta, PMS_Snapshot, Org_KPI and other operational sheets. Include optional User_Profiles and User_Visits if present.
- Test restore only in a separate staging project configured with the copied spreadsheet ID. Do not replace the live DB_ID or initialize another live database during testing.
- To roll back code, select the last known-good Apps Script version in Manage deployments for the existing web app; retain the same URL. Pause automated publishing during rollback to avoid overriding the restored version.
- A code rollback does not undo database edits. Recover data separately and reconcile writes made after the backup.
- Do not change access permissions, enable reminders or share the private database without owner approval.

## Production approval
Before team onboarding confirm corporate authorization for the storage location, authenticated multi-user tests, backup restore drill, completed acceptance checks and owner approval. Project owner, Admin, Team Lead, Member and Viewer are the supported permission levels. Team Lead access is restricted to the lead's own tasks and active direct reports in Member or Team Lead roles. Admin sets each reporting manager through the employee profile. Unassigned tasks, indirect reports, global PMS operations and admin controls are excluded from Team Lead access. Team Leads can update scoped tasks and milestones but cannot assign, create, change deadlines, or edit another user's commitment. Existing Member and Viewer workspace-wide read access is unchanged. Workstream profile fields are informational, not access restrictions. Validate that this policy matches corporate requirements before onboarding. The application is staging until these checks are complete.


## Owner-only live benchmark and isolated recovery runbook
- **Benchmark:** in authenticated owner-only staging, use the browser Network and Performance panels (or a stopwatch for visible responsiveness). Record five initial page loads, five board refreshes and five project switches. Record median and worst observed times, browser/network conditions, record count and release version. Do not create or edit real business tasks to benchmark writes. Use synthetic records in the isolated recovery project for save latency.
- **Recovery preflight:** use a new private copy of the last verified database backup; never use the backup itself for write testing. In the copy, confirm all source tabs and optional tables are present, task IDs are unique, and child references point to existing tasks. Compare source and copy row counts and data, including the PMS reconciliation exceptions rather than modifying them.
- **Isolated app:** create a separate Apps Script project as the protected owner, copy the known-good repository source and manifest, set ADMIN_EMAIL to the owner and DB_ID to the **test copy**. Check that the test DB_ID differs from both the live database and the retained backup. Deploy owner-only. Do not repoint the existing staging deployment or change the live project properties.
- **Recovery acceptance:** open the isolated app, compare task counts and milestone references, then create one explicitly labeled synthetic Backlog item and verify that it appears in the test copy only. Add a synthetic subtask, update its status, verify activity history, refresh, and confirm the live database is unaffected. Recheck task counts in live and backup. Keep the test copy restricted. Archive or remove test assets only after owner approval.
- **Release gate:** record the isolated project URL, test-copy URL, release version, test outcome and date in a private operational log. The current readback-verified spreadsheet backup is not evidence of an application-level restore.
- **Security:** source code is not an authorization boundary. Keep authorization on every server RPC; never replace active-user identity with the deploying user's identity. Confirm the repository visibility and corporate storage approval before production. Owner-only staging and test accounts must not be mistaken for production readiness.
