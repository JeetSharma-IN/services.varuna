# VARUNA OS — Website + Customer Portal + Operations Backend

**Project:** Varuna OS MVP 0.1.0  
**Frontend source:** the VRYZONICS / Varuna website files supplied in this conversation (V8.x source)  
**Backend:** Java 21, Spring Boot 4.2.1, Spring Security, PostgreSQL 18.7, Flyway  
**Architecture:** modular monolith; plain HTML/CSS/JavaScript frontend; REST API

> This is a substantial first implementation, not a production-certified system. The backend could not be compiled or started in the build environment because Maven and Docker are not installed there and package downloads are unavailable. JavaScript syntax and static project checks are included in the handover report. Run the full build locally before using real customer data.

## 1. What this project contains

### Public website

The latest supplied website has been copied into `website/` and integrated with API configuration. It retains the seven original pages and source styling, plus the newly added directory and customer-facing account pages.

- Home, About, Contact, Partner with Varuna
- Varuna Travels, Varuna Medical Assist, Varuna Luxury
- Hospitals, Doctors, Specialities, Patient Journey, Request Assistance
- Privacy Notice draft
- CMS-rendered page route (`cms-page.html?slug=...`)
- Customer portal: login, registration, verification, password recovery, dashboard
- Staff/admin operations console

### Customer accounts

- Email + password registration and login
- Short-lived signed JWT access token
- Rotating refresh token stored as an HttpOnly cookie; token hashes are stored in PostgreSQL
- Optional production email verification (enabled in `application-prod.yml`)
- One-use, expiring email-verification and password-reset tokens (only token hashes stored)
- Customer profile: name, phone, country, city, date of birth and profile-photo upload/preview
- Customer request history, status and customer-visible staff updates
- Private document upload, listing and download

### Documents

- PDF, JPEG and PNG only; server-side file-signature checks
- 10 MB maximum by default
- AES-256-GCM encryption at rest
- Stored outside the public web root in `DOCUMENT_STORAGE_PATH`
- Owner-only access by default; admin/manager and limited medical-coordinator access are role checked
- New files start as `PENDING_REVIEW`; a staff member must mark them reviewed or rejected

**Important limitation:** this MVP does not include an antivirus engine, OCR, DLP, S3/object-storage integration or an automated quarantine scanner. Manual review status is not a substitute for malware scanning. Do not upload real passports, IDs or medical files to a publicly accessible demo. For production, add malware scanning/quarantine and a documented retention/deletion process before accepting sensitive files.

### Requests, issues and booking workflow

Requests cover:

- General enquiries and support issues
- Travel, flight tickets, hotels, tours and ground transportation
- Passport and visa assistance
- Medical coordination (non-clinical facilitation)
- Luxury travel and corporate travel
- Document assistance and partnerships

Staff can create a request on behalf of a customer, assign/track it, set priority, update its status, add customer-visible notes and send an email from the configured Varuna mailbox.

A request is **not** a confirmed airline, hotel, hospital, passport or visa booking. The workflow tracks the request and supplier confirmation process. Actual booking/payment/visa submission integrations are not included; they require approved provider APIs/accounts, contracts, credentials and operational procedures. Government authorities and embassies retain all passport/visa decisions.

### Admin and staff console

Open `website/portal/admin.html` after signing in with an authorised staff account.

The dashboard includes:

- Total accounts; new accounts and active logins in the last 30 days; recent sign-ins in the last 15 minutes (not a live-online counter)
- Total, open, completed and cancelled requests, plus breakdowns by service type and request status
- Page views and estimated unique website sessions (30 days and all-time)
- Documents pending review
- Recent request activity, audit events and outgoing email records
- User/role management (ADMIN only)
- Service-request/order management and staff-created requests
- Customer-visible request updates
- Email to a request's registered contact, sent from the configured Varuna mailbox
- Editable public navigation: add, hide, reorder, update or remove items (seeded items are Home, Hospitals, Doctors, Specialities, Patient Journey and Request Assistance)
- CMS page records: create, edit, publish and delete (the seven hand-designed source pages still require a code/content deployment to change their main body copy)
- Hospital, doctor and speciality directory management
- Document review
- Audit history

“Active users” means accounts that logged in during the last 30 days; it is not a real-time online-presence counter. Unique visitors are estimated from a random first-party session ID, hashed before storage; analytics are not a full marketing analytics platform.

## Build fixes included

- Patch 001: corrected the Spring Security JWT authority converter generic type in `SecurityConfig.java`.
- Patch 002: removed an unused Jackson 2 `ObjectMapper` import/injection from `RequestService.java`, which was incompatible with the Spring Boot 4.2.1 Jackson 3 setup.

See `docs/PATCH-001-maven-security-authority.md` and `docs/PATCH-002-remove-unused-jackson2-mapper.md` for details.

## 2. Project layout

```text
varuna-os/
├── backend/
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/varuna/os/    # Spring Boot modular monolith
│       └── resources/
│           ├── application*.yml
│           └── db/migration/      # Flyway SQL migrations
├── website/                      # Static frontend supplied by Varuna
│   ├── index.html
│   ├── varuna-travels.html
│   ├── medical-assist.html
│   ├── varuna-luxury.html
│   ├── hospitals.html / doctors.html / specialities.html
│   ├── portal/                   # Customer and admin portal
│   ├── api-config.js
│   └── assets/
├── ops/nginx-security.conf
├── docs/
├── docker-compose.yml
└── .env.example
```

## 3. Local setup on Windows

### Option A — Docker Desktop (simplest full-stack setup)

1. Install **Docker Desktop** and make sure its engine is running.
2. Open this project folder in VS Code.
3. Copy `.env.example` to `.env`.
4. Edit `.env`. Set `BOOTSTRAP_ADMIN_EMAIL` and a unique `BOOTSTRAP_ADMIN_PASSWORD` of at least 14 characters. Do not commit `.env` to Git.
5. In the VS Code terminal at the project root, run:

```powershell
docker compose up --build
```

6. Wait for the PostgreSQL health check and API startup. The API should listen at `http://localhost:8080`.
7. In `website/api-config.js`, set:

```js
window.VARUNA_CONFIG = { apiBase: 'http://localhost:8080' };
```

8. Serve the `website/` folder with VS Code Live Server. Allow the exact Live Server origin (for example `http://127.0.0.1:5500`) in `CORS_ALLOWED_ORIGINS` in `.env`. Restart Compose after changing environment variables:

```powershell
docker compose down
docker compose up --build
```

9. Open `portal/login.html` and sign in with the bootstrap admin account. The admin console is `portal/admin.html`.

The Compose file is intended for local development. It uses the `local` profile, local-only example secrets, disabled SMTP and an HTTP cookie configuration. PostgreSQL 18 uses a versioned `PGDATA` directory under `/var/lib/postgresql/18/docker`; the named volume is mounted at `/var/lib/postgresql` to persist the full PostgreSQL 18 data tree. **Do not deploy this Compose configuration unchanged to production.**

### Option B — Run the API directly

Requirements: Java 21, Maven 3.9+, PostgreSQL 18.x.

1. Create a PostgreSQL database/user matching `application-local.yml`, or override `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` and `SPRING_DATASOURCE_PASSWORD`.
2. From `backend/`, run:

```powershell
mvn spring-boot:run
```

3. Serve `website/` with Live Server and set `website/api-config.js` to `http://localhost:8080`.

Python is not required. Node.js is not required for this no-build frontend. Java and PostgreSQL (or Docker Desktop) are required for the backend.

## 4. First administrator and staff accounts

- The first administrator is created only when `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` are configured at startup. The sample `.env.example` intentionally leaves these empty so a predictable demo admin account is never created by default.
- The bootstrap password must be at least 14 characters.
- New public registrations receive only the `CUSTOMER` role.
- An administrator can promote an existing customer to `STAFF`, `MANAGER` or `MEDICAL_COORDINATOR` in **Admin → Users**.
- Only `ADMIN` can manage user roles. Managers can manage navigation/content/directories but cannot change account roles.
- Do not share the admin account. Create separate accounts for each employee.

If the bootstrap email already exists in the database, the runner does not overwrite its password or roles. Use the admin portal to manage subsequent staff accounts.

## 5. Email configuration

Local mode has email disabled. To enable outbound email, configure the SMTP environment variables on the API host:

- `MAIL_ENABLED=true`
- `MAIL_HOST`, `MAIL_PORT`
- `MAIL_USERNAME`, `MAIL_PASSWORD`
- `MAIL_SMTP_AUTH=true`, `MAIL_SMTP_STARTTLS=true`
- `MAIL_FROM` (a real Varuna-controlled sender address)
- `MAIL_REPLY_TO` (a monitored Varuna inbox)
- `PUBLIC_BASE_URL` (the exact public website base URL used to create verification/reset links)

Messages are sent **from Varuna's configured mailbox** to the customer's registered email. The system does not impersonate or forge the customer's identity. Email replies go to the configured Varuna reply-to address. The staff console records request-related outgoing email metadata; message bodies are not retained in the email log.

For production, email verification is enabled. Test registration, verification links, forgot-password and reset-password flows with the actual SMTP provider before inviting customers.

The application rate limiter uses the servlet request remote address and does not trust arbitrary client-supplied `X-Forwarded-For` values. If deployed behind Nginx, the trusted reverse proxy must overwrite forwarded client-IP headers (for example, `proxy_set_header X-Forwarded-For $remote_addr;`) and the API must not be directly reachable around that proxy. For larger production traffic, move rate limiting to a shared gateway/Redis-backed store.

## 6. Production environment variables

Use a separate production secret manager or protected environment configuration. Do not put production secrets in Git, website JavaScript, a public repository, or an `.env` file deployed with the static site.

Required/important values:

- `SPRING_PROFILES_ACTIVE=prod`
- `DATABASE_URL=jdbc:postgresql://<private-db-host>:5432/varuna_os`
- `DATABASE_USERNAME`, `DATABASE_PASSWORD`
- `JWT_SECRET`: base64-encoded random 32 bytes or more
- `DOCUMENT_ENCRYPTION_KEY`: base64-encoded **exactly 32 random bytes**; back it up securely and never rotate it without a document re-encryption migration
- `DOCUMENT_STORAGE_PATH`: private persistent volume outside the web root
- `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (only for first admin creation)
- `PUBLIC_BASE_URL`, `CORS_ALLOWED_ORIGINS` (exact HTTPS origins only)
- SMTP values listed above
- `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=None` for the cross-origin refresh cookie setup

PowerShell 7 / Windows PowerShell can generate separate 32-byte keys with:

```powershell
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
[Convert]::ToBase64String($bytes)
```

Generate one value for `JWT_SECRET` and a different value for `DOCUMENT_ENCRYPTION_KEY`.

### Domain/cookie deployment note

The current public site has been hosted on GitHub Pages. A GitHub Pages origin and a separately hosted API are cross-site. Modern browsers may block third-party refresh cookies even with `SameSite=None`. For reliable persistent sessions, use a custom domain for the website and an API subdomain under the same registrable domain (for example `www.example.com` + `api.example.com`), HTTPS on both, exact CORS origins, and reverse-proxy cookie/security settings. Do not rely on `*.github.io` cross-site cookies for production customer sessions.

GitHub Pages does not apply the `_headers` file. Apply security headers at a hosting platform that supports them or at the reverse proxy/API gateway. The supplied `_headers` and Nginx examples are templates; replace `https://api.your-domain.example` with your real API origin and test the Content Security Policy with all used image/font/script hosts.

## 7. API overview

### Authentication

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me` (authenticated)
- `POST /api/v1/auth/verify`
- `POST /api/v1/auth/password/forgot`
- `POST /api/v1/auth/password/reset`

### Customer

- `GET/PUT /api/v1/customer/profile`
- `GET/POST /api/v1/customer/requests`
- `GET /api/v1/customer/requests/{id}/notes`
- `GET/POST /api/v1/documents`
- `GET /api/v1/documents/{id}/download`

### Public enquiry and directories

- `POST /api/v1/public/enquiries`
- `POST /api/v1/public/analytics/page-view`
- `GET /api/v1/public/navigation`
- `GET /api/v1/public/pages/{slug}`
- `GET /api/v1/public/hospitals`
- `GET /api/v1/public/doctors`
- `GET /api/v1/public/specialities`

### Staff/admin

- `GET /api/v1/admin/dashboard/overview`
- `GET/POST /api/v1/admin/requests`
- `PATCH /api/v1/admin/requests/{id}`
- `POST /api/v1/admin/requests/{id}/notes`
- `POST /api/v1/admin/requests/{id}/email`
- `GET /api/v1/admin/users`; `PATCH /api/v1/admin/users/{id}/access` (ADMIN only)
- `/api/v1/admin/cms/navigation` and `/api/v1/admin/cms/pages` (ADMIN/MANAGER changes)
- `/api/v1/admin/hospitals`, `/doctors`, `/specialties` (ADMIN/MANAGER changes)
- `/api/v1/admin/documents` (restricted document review)
- `GET /api/v1/admin/emails`, `GET /api/v1/admin/audit`

## 8. Important operational/legal boundaries

- Medical Assist is a **non-clinical facilitator**. It does not diagnose, prescribe, recommend clinical treatment or guarantee outcomes.
- Only publish doctor/hospital records after identity, current affiliation, qualifications/accreditation and written publication permission are checked. The software enforces a published/permission/verification gate for doctor records, but humans must verify the underlying facts.
- Hospital and doctor directories are initially empty. No sample clinicians or hospitals have been invented.
- The admin request tracker can hold booking/visa/passport requests, but actual supplier booking and government submissions are manual coordination until appropriate integrations, contracts and permissions exist.
- The privacy notice in `website/privacy.html` is a draft requiring professional legal review.
- Medical/identity document handling requires a documented purpose, granular consent, retention schedule, deletion process, access review and incident response. The present MVP implements basic consent, access control, encryption and audit events, but is not a DPDP compliance certification.
- Rate limiting is in-memory and per API process. For multi-instance production, replace it with Redis or an API gateway. Ensure the reverse proxy overwrites/trusts `X-Forwarded-For`; never trust arbitrary client-provided forwarding headers.
- Add backups and test restoration for both PostgreSQL and the private encrypted document volume. Losing the document encryption key makes stored uploads unrecoverable.
- Add malware scanning, alerting, dependency scanning, automated tests, monitoring, data export/deletion workflows, and a production incident-response runbook before accepting high-risk documents at scale.

## 9. Current implementation limitations

- This build environment has Java 21 and Node.js but does not have Maven or Docker, and cannot fetch build dependencies. Therefore the Spring backend has **not** been compiled or booted here. Run the Docker/Maven build locally and resolve any dependency/compiler issues before deployment.
- The frontend scripts can be syntax-checked locally; syntax checks do not prove that the backend routes, database schema and runtime security are fully correct.
- SMTP, payment gateway, flight/hotel supplier APIs, WhatsApp provider, passport/visa government integrations and automated malware scanning are not configured.
- Website enquiries are sent to the API only after `website/api-config.js` is configured. With the default empty API base, the site correctly remains in preview mode.
- The static source pages remain manually designed. CMS-created content is available via `cms-page.html?slug=<slug>`; navigation can point to these routes. CMS data does not automatically rewrite the handcrafted seven HTML page layouts.

## 10. Before launch checklist

- [ ] Compile/package the backend with Maven or build it with Docker.
- [ ] Run migrations against a fresh PostgreSQL database and test a restore.
- [ ] Set unique production JWT and document-encryption keys; store backups safely.
- [ ] Configure a real Varuna SMTP sender and test verify/reset and customer email.
- [ ] Put website and API on HTTPS custom domains; configure exact CORS and cookie policy.
- [ ] Set `website/api-config.js` to the production API origin.
- [ ] Configure CSP/security headers with the actual API and asset hosts.
- [ ] Create the first administrator and separate employee accounts.
- [ ] Test customer registration, sign-in, refresh, sign-out, password recovery and disabled accounts.
- [ ] Test request creation, staff assignment, customer-visible updates and email logs.
- [ ] Test access isolation between two customer accounts and between staff roles.
- [ ] Test document encryption, permissions, restore, manual review and deletion.
- [ ] Add malware scanning and retention/deletion procedures before accepting real identity/medical files.
- [ ] Verify all real hospital/doctor data and publication permissions before publishing directories.
- [ ] Review the privacy notice, consent language and healthcare-facilitation compliance with qualified advisers.
- [ ] Integrate booking/payment providers only after contracts and credentials are approved.
