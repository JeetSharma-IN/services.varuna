# Patch 015 — Unlimited Streaming Backup & Restore (Zero App Size Cap)

## Changes Included
1. **Removed All Artificial Backup Upload/Restore Size Caps:**
   - `application.yml`: set `spring.servlet.multipart.max-file-size: -1`, `max-request-size: -1`, `file-size-threshold: 2MB` (spills uploads > 2 MB straight to disk), and `server.tomcat.max-swallow-size: -1`.
   - `AppProperties.java` & `application.yml`: set default `app.backup.max-restore-bytes: -1` (unlimited; still optionally configurable via `BACKUP_MAX_RESTORE_BYTES`).
   - Removed the 100 MB uncompressed and 2,500-entry caps in `BackupService.java` while keeping strict Zip Slip path traversal validation, SHA-256 verification, and active ADMIN safety checks.
2. **True Low-Memory Streaming Architecture:**
   - **Download (`AdminBackupController` & `PublicSystemController`):** Streams the ZIP synchronously straight to `HttpServletResponse.getOutputStream()`, reading each photo from PostgreSQL one row at a time so heap usage never grows with total archive size.
   - **Inspect (`BackupService.inspectBackupZip`):** Streams `MultipartFile.getInputStream()` directly without holding binary photos in memory.
   - **Restore (`BackupService.restoreBackupZip`):** Spills the uploaded ZIP to a temporary disk file (auto-deleted in `finally`), validates manifest/SHA-256/ADMIN first, then streams each `media/*` entry one by one into PostgreSQL inside a single `@Transactional` block.
3. **UI Update (`website/portal/admin.html`):**
   - Removed the `max 50 MB` restriction label and bumped cache-busters to `?v=15.0`.
