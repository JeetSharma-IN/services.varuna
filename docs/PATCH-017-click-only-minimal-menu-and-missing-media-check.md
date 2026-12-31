# Patch 017 — Minimal Click-Only "On This Page" Menu & Missing-Media Health Check

## Changes Included
1. **Disabled Auto-Open & Redesigned "On This Page" Menu (`styles.css`, `script.js`, all 14 public HTML pages):**
   - Completely removed scroll auto-opening and the Auto/Off toggle button.
   - Redesigned into a sleek 36px bottom-left pill showing the live active section name; clicking opens a compact 224px section menu (`✕`, outside-click, or `Esc` closes it) with zero content overlap while browsing.
2. **Missing-Media Backup Integrity Check (`BackupService.java`, `portal.js`):**
   - `GET /api/v1/admin/backup/status` now checks whether every Hospital and Doctor referencing `/api/v1/public/media/...` actually has its binary file stored in PostgreSQL `media_assets`.
   - If any older pre-Patch-11 record is missing its photo from database storage, the **Backup & Restore** banner explicitly names the Hospital or Doctor so the admin can re-upload it once.
