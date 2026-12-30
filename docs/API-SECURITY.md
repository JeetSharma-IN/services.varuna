# API and security notes

## Authentication model

- Passwords are stored with BCrypt (cost 12), never in plain text.
- Access tokens are short-lived JWTs (15 minutes by default).
- Refresh tokens are 48 random bytes, stored only as SHA-256 hashes and rotated on refresh.
- The refresh token is in an HttpOnly cookie scoped to `/api/v1/auth`; the separate CSRF cookie/value is checked on refresh/logout.
- The `/api/v1/auth/me` endpoint is explicitly authenticated. Authentication endpoints other than `/me` are public as appropriate.
- Registration always creates `CUSTOMER`; staff roles are granted by an administrator.

## Role boundaries

- `CUSTOMER`: own profile, requests and documents.
- `STAFF`: request operations and customer communications.
- `MEDICAL_COORDINATOR`: relevant coordination and narrowly scoped medical-document access.
- `MANAGER`: operational management, CMS and directory changes, document review/deletion.
- `ADMIN`: role management and full administration.

The API enforces role checks server-side; hiding an admin button in the UI is not a security boundary.

## File handling

Accepted formats are checked by file signature (PDF/JPEG/PNG), not only file extension. Uploads are encrypted with AES-256-GCM using a unique nonce per file and stored outside the website root. The encryption key is a 32-byte environment secret. Files are not publicly addressable. The current `scanStatus` is a manual workflow state, not evidence of an antivirus scan.

## Rate limits

An in-memory IP window limits login, registration, password recovery, verification, public enquiries and page-view analytics. It is per-process only and should be replaced with a shared store or gateway for horizontally scaled deployments. Correct trusted-proxy configuration is required for client IP handling.

## Email

Email sends from a configured Varuna-controlled address. The request email endpoint chooses the recipient from the stored request, not from a client-supplied recipient field. This is intentionally designed not to impersonate a customer.

## Audit trail

Account registration/login, profile changes, request updates and notes, document uploads/access/review/deletion, CMS operations and email sending are recorded. Audit retention, export and tamper-evident storage should be addressed before production.
