# Deployment checklist
1. Use a company-approved Google Workspace account and private storage. Confirm corporate data policy permits Sheets.
2. Check out feature/team-workflows for staging. Create a standalone Apps Script project at script.google.com. Enable Apps Script API if using clasp.
3. Copy the src files into the editor (Code.gs, Index.html, manifest). Alternatively configure local clasp with scriptId and rootDir src; do not commit .clasp.json.
4. Set ADMIN_EMAIL in Project Settings > Script properties. Run setupWorkspace_ as owner and authorize. For existing data run migrateWorkspace_ instead.
5. Deploy a test web app executing as owner with access restricted to the organization. Never deploy anonymously. Verify Session.getActiveUser().getEmail() for each intended user; if blank, stop and resolve the identity architecture before entering data.
6. Add approved accounts through Administration. Test admin, member, viewer and unauthorized identities using separate accounts.
7. Run acceptance checks in README against synthetic data. Confirm private spreadsheet permissions, backups and restore procedure.
8. Merge reviewed changes only after tests; create a versioned production deployment. Keep the previous version for rollback.

CI smoke checks do not emulate Google Apps Script services or browser interactions. Deployment requires owner authorization.
