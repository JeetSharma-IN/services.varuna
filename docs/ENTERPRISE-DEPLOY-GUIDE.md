# Varuna OS — Enterprise Zero-Downtime & Backup Playbook

Follow this exact sequence so nothing ever goes dark and zero data is ever lost.

## Phase 1: Deploy Patch 14 (Zero Data Loss)
1. Upload the updated `backend/` and `website/` folders to `JeetSharma-IN/services.varuna` (`main` branch).
2. Wait for Render (`services-varuna-api`) to reach **Live** and GitHub Actions (Pages) to turn green.
3. Hard-refresh (`Ctrl + Shift + R`) `portal/admin.html`, open **Team & Settings -> Backup & Restore**, and click **Download Full Backup (.zip)**.
   - Save that `varuna-full-backup-*.zip` safely on your computer / private Google Drive.

## Phase 2: Replace Render's Expiring 30-Day Free Database (CRITICAL)
Render Free PostgreSQL expires after 30 days and deletes all data 14 days later. Choose one option before Day 30:

### Option A — $0 Permanent PostgreSQL on Neon
1. Create a free account at `https://neon.tech` -> Create Project (`varuna-prod`, PostgreSQL 17/18, region closest to your Render service).
2. Copy the connection parameters from Neon's Connection Details (`host`, `database`, `user`, `password`).
3. In Render -> `services-varuna-api` -> **Manage -> Environment**, update:
   - `DATABASE_URL` = `jdbc:postgresql://<neon-host>/<neon-db>?sslmode=require`
   - `DATABASE_USERNAME` = `<neon-user>`
   - `DATABASE_PASSWORD` = `<neon-password>`
4. Save Changes and wait for Render to boot **Live** (Flyway automatically creates V1–V7 on Neon and `BootstrapAdminRunner` creates your admin login).
5. Sign in to `portal/admin.html` -> **Team & Settings -> Backup & Restore** -> upload the `varuna-full-backup-*.zip` you saved in Phase 1 -> type `RESTORE` -> click **Restore Everything**. Every lead, hospital, doctor, photo, email log, and account is restored in seconds.

### Option B — Render Paid Managed PostgreSQL ($6/mo + $0.30/GB)
1. In Render -> `varuna-db` -> Upgrade Plan to Paid Postgres (enables automated Point-In-Time Recovery and removes the 30-day expiry).
2. Optional: Upgrade `services-varuna-api` to Starter ($7/mo) to eliminate 15-minute idle sleep and unlock outbound SMTP email ports.

## Phase 3: Keep the Site Awake & Monitored 24/7 (Free)
1. Create a free account on `https://uptimerobot.com` (or Better Stack).
2. Add an HTTP(s) monitor pointing to:
   - `https://services-varuna-api.onrender.com/api/v1/public/ping`
   - Interval: **Every 5–10 minutes**
   - Alert email: your personal email so you are notified immediately if anything ever goes down.

## Phase 4: Lock Down Production Admin Security
1. In Staff Desk -> **Team & Settings -> Team & Accounts**, create your personal `ADMIN` account with a strong unique password (14+ characters).
2. Sign out, sign back in with your new `ADMIN` account, and disable `admin@varuna.local`.
3. In Render -> `services-varuna-api` -> **Manage -> Environment**, remove `BOOTSTRAP_ADMIN_PASSWORD` and `BOOTSTRAP_ADMIN_EMAIL`.

## Phase 5: Optional Hands-Free Automated Backups
1. Generate a random 48-character secret and add it in Render Environment as `BACKUP_WEBHOOK_TOKEN`.
2. From a **private** backup machine or private cloud scheduler, fetch:
   ```bash
   curl -f -H "X-Backup-Token: $BACKUP_WEBHOOK_TOKEN" \
     -o "varuna-backup-$(date +%F).zip" \
     "https://services-varuna-api.onrender.com/api/v1/public/backup/scheduled"
   ```
3. Never commit backup `.zip` files or `BACKUP_WEBHOOK_TOKEN` to a public GitHub repository.
