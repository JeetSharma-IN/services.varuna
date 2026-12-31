# Patch 014 — Enterprise One-Click Backup & Restore, Brute-Force Lockout & Resilience

## What Was Added
1. **One-Click Full Backup & Transactional Restore Engine (`BackupService.java`, `AdminBackupController.java`):**
   - `GET /api/v1/admin/backup/status` — live row counts across all 12 data tables + media asset count/size + last backup/restore timestamps.
   - `GET /api/v1/admin/backup/download` — exports one verified `.zip` (`manifest.json` with SHA-256 checksum, `database.json`, `media/*` binary photos, `README-RESTORE.txt`).
   - `POST /api/v1/admin/backup/inspect` — pre-flight dry-run validation (Zip Slip / Zip Bomb protection, SHA-256 checksum check, active ADMIN safety check, exact count preview).
   - `POST /api/v1/admin/backup/restore` — atomic `@Transactional` full database + photo restore using explicitly typed PostgreSQL JDBC parameters.
2. **Uptime Ping & Optional Scheduled Backup Webhook (`PublicSystemController.java`):**
   - `GET /api/v1/public/ping` — lightweight 24/7 uptime monitor endpoint.
   - `GET /api/v1/public/backup/scheduled` — disabled by default; requires `BACKUP_WEBHOOK_TOKEN` (>= 32 chars) via `X-Backup-Token` header with constant-time comparison and hourly rate limiting.
3. **Enterprise Security Hardening:**
   - Per-account brute-force lockout in `AuthService.java` (5 consecutive failed attempts -> 15-minute lockout + `LOGIN_LOCKED` audit event).
   - Strict HTTP security headers in `SecurityConfig.java` (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`).
   - Increased multipart limit to 50 MB in `application.yml` for large photo-rich backup restores while keeping `DirectoryMediaController` at 5 MB per image.
4. **Frontend Staff Desk & Cold-Start Resilience:**
   - New **Backup & Restore** (`ADMIN`-only) tab under **Team & Settings** + quick shortcut on Today's Desk.
   - One-click **Download Full Backup (.zip)**, **Download Website Code (.zip)**, and 2-step verified **Restore** UI.
   - Automatic cold-start retry & wake-up status feedback in `website/directory.js`, `website/script.js`, and `website/portal/portal.js`.
