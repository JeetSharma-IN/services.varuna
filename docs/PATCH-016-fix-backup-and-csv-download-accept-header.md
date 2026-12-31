# Patch 016 — Fix Backup ZIP & CSV Download 500 Error (Accept Header Negotiation)

## Root Cause
`portal.js`'s `raw()` helper unconditionally set `Accept: application/json`, while `/api/v1/admin/backup/download` (`produces = "application/zip"`) and `/api/v1/admin/requests/export.csv` (`produces = "text/csv;charset=UTF-8"`) rejected `Accept: application/json` with `HttpMediaTypeNotAcceptableException` (406), which `ApiExceptionHandler`'s catch-all turned into a generic 500 (`"An unexpected error occurred. Reference the server log for details."`).

## Fixes
1. `AdminBackupController.java`, `PublicSystemController.java`, and `AdminRequestController.java`: removed restrictive `produces` mapping filters (each endpoint sets its exact response `Content-Type` header directly).
2. `BackupService.java`: avoided closing the underlying Tomcat servlet `OutputStream` inside `ZipOutputStream` before `response.flushBuffer()` (calls `zos.finish()` + `zos.flush()` cleanly) and guarded post-stream audit logging.
3. `ApiExceptionHandler.java`: added explicit `HttpMediaTypeNotAcceptableException` -> `406` handling.
4. `website/portal/portal.js`: `raw()` now preserves caller-specified `Accept` headers, and backup/CSV download calls pass proper `Accept` headers (`application/zip, */*` and `text/csv, */*`).
