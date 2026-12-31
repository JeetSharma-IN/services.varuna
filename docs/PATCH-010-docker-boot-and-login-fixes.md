# Patch 010 — Docker Boot, Repository Compilation & Portal Login Fixes

## Summary of Fixes

1. **Missing Spring Data JPA repository methods (Docker/Maven compile fix):**
   - `AnalyticsEventRepository`: added `countByCreatedAtAfter`, `countUniqueVisitorsSince`, and `countUniqueVisitorsAllTime` (targeting `sessionKeyHash`).
   - `ServiceRequestRepository`: added `countByServiceTypeGrouped()` and `countByStatusGrouped()`.
   - `AdminDashboardController`: updated `serviceBreakdown` to call `countByServiceTypeGrouped()` (avoiding overloaded repository method ambiguity) with null-safe string conversion.
   - `AuditLogRepository`: added `findTop100ByOrderByCreatedAtDesc()`.
2. **Production startup crash when SMTP is disabled:**
   - `application-prod.yml`: added safe defaults for `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_ENABLED`, `MAIL_SMTP_AUTH`, `MAIL_SMTP_STARTTLS`, and `REQUIRE_EMAIL_VERIFICATION`.
   - `MailService`: added null-safety guards on `from` and `replyTo`.
3. **JWT & CORS hardening:**
   - `SecurityConfig`: fixed `jwtSecretKey()` so 32-character UTF-8 secrets are never shrunk below 32 bytes by accidental Base64 decoding; trimmed and stripped trailing slashes from `CORS_ALLOWED_ORIGINS`; removed unused imports.
   - `JwtService`: injected the shared `SecretKey` bean from `SecurityConfig` so signing and verification always match.
   - `application-prod.yml` / `application-local.yml`: extended default access token duration to 120 minutes (configurable via `JWT_ACCESS_MINUTES`) so cross-site GitHub Pages sessions stay logged in smoothly.
4. **Docker local boot & bootstrap admin:**
   - `docker-compose.yml`: switched PostgreSQL tag to `postgres:18-alpine`, updated TCP `pg_isready -h 127.0.0.1` healthcheck, defaulted local `BOOTSTRAP_ADMIN_EMAIL` (`admin@varuna.local`) and `BOOTSTRAP_ADMIN_PASSWORD` (`VarunaAdmin2026!`), and added a lightweight `web` (`nginx:alpine`) service serving `website/` at `http://localhost:5500`.
   - `BootstrapAdminRunner`: trimmed email before lookup and added startup log messages.
   - `backend/Dockerfile`: added dependency layer caching (`mvn -B dependency:go-offline || true`).
5. **Frontend & Portal Login fixes:**
   - `website/api-config.js`: points `localhost`/`127.0.0.1` to `:8080` and production (GitHub Pages) to `https://services-varuna-api.onrender.com`.
   - `website/portal/portal.js`: removed redirect to deleted `dashboard.html`, separated dashboard data fetch errors from auth failures (preventing false logout loops), added clear cold-start/connection error messages, and synced theme storage key (`varuna-theme`) with `website/script.js`.
