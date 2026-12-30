# Varuna OS MVP — Static Validation Report

Date: 30 December 2026 (updated after final integration checks)

## Checks performed in this environment

- JavaScript syntax: `node --check` passed for the main website script, directory renderer, CMS renderer and customer/staff portal script.
- HTML structure: 21 HTML files inspected; no duplicate element IDs found.
- Local HTML links/assets: all relative `href` and `src` references resolve to existing files.
- CSS syntax: `tinycss2` reported zero top-level parse errors in the main website, directory and portal stylesheets.
- Maven POM: valid XML.
- YAML: Docker Compose and all Spring application YAML files parse successfully.
- Staff-created request form: checked against the complete `ServiceType` enum; all request categories are selectable, with priority and additional operational details.

## Checks not performed

- Java/Maven compilation and automated Java tests were not run because Maven is not installed in this environment and dependency downloads are unavailable.
- Docker image build, PostgreSQL startup, Flyway execution and API integration tests were not run because Docker is not installed here.
- SMTP delivery, browser cookie behaviour, production CORS, real document upload/download and external supplier integrations have not been live-tested.

## Important pre-production work

1. Run `docker compose up --build` on a machine with Docker Desktop and inspect the API logs/Flyway output.
2. Add automated Java unit/integration tests and run `mvn test`.
3. Configure production secrets, HTTPS, same-site website/API domains, SMTP, CORS and security headers.
4. Add malware scanning/quarantine before accepting customer documents. Manual review status is not antivirus scanning.
5. Have the privacy notice, consent language, medical-data process, directory permissions and staff access matrix reviewed by qualified Indian counsel.
6. Connect approved airline/hotel/payment or government/provider integrations only after commercial agreements and credentials exist.
7. Test the full registration, email verification, login, refresh, password reset, customer request, staff assignment, email, directory/CMS edit and document access workflows in staging.

This report deliberately distinguishes static checks from a real running-system test.
