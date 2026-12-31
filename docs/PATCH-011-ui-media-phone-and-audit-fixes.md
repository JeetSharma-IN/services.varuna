# Patch 011 — Persistent Photo Storage, UI Alignment, Phone Validation & Full Audit Fixes

## Changes Included

1. **Persistent Hospital & Doctor Photos (Fixes Disappearing / Unregistered Hospital Images):**
   - Added Flyway migration `V7__directory_media_assets.sql` (`media_assets` table in PostgreSQL).
   - Updated `DirectoryMediaController.java` to save and serve uploaded directory images directly from PostgreSQL (with local disk fallback) so images survive Render free-tier sleep/restarts.
   - Updated `AdminDirectoryController.java` & `HospitalRepository.java` to return sorted `AdminHospitalView` DTOs and normalize `/api/v1/public/media/...` paths.
   - Updated `website/portal/portal.js` with client-side Canvas image normalization (handles AVIF/GIF/oversized camera photos cleanly), upload-in-progress button locking so Save never races ahead of photo upload, and clear green/red status feedback.
   - Added graceful placeholder fallback on image error in `website/directory.js` and `website/portal/portal.js`.

2. **Varuna Health Dropdown Number Badges (`01`–`05`):**
   - Fixed `.nav-dropdown-item span` selector leak in `website/styles.css` (now scoped to `.nav-dropdown-item > div > span`) so `.nav-item-badge` circles keep perfect horizontal and vertical centering.

3. **Right-Side "On This Page" Rail Overlap & Off-Center Icon:**
   - Updated `website/styles.css` and `website/script.js` so the side rail stays cleanly docked at `40px` without auto-expanding over page content on scroll on standard desktop screens (`< 1640px`), opening cleanly on hover/focus/click.
   - Replaced the raw `⚡` emoji with a crisp inline SVG inside a dead-center `26px × 26px` toggle button (`gap: 0` when collapsed).

4. **Strict Phone Number Validation (Frontend + Backend):**
   - Added `inputmode="tel"`, regex `pattern`, and live character sanitizers blocking letters across all public enquiry forms (`contact.html`, `medical-assist.html`, `varuna-travels.html`, `varuna-yatra.html`), `website/script.js`, `portal/admin.html`, and `website/portal/portal.js` (including Quick Punch, Edit Hospital, and Edit User modals).
   - Enforced `@Pattern` and 7–15 digit checks in `RequestDtos.java`, `RequestService.java`, `AdminDirectoryController.java`, `AdminUserController.java`, and `UserDtos.java`.

5. **Full-Site Polish & Bug Fixes:**
   - Added missing CSS definitions (`.sr-only`, `.btn-ghost`, `.cards-grid`, `.feature-card`, `.card-num`, `.contact-grid`, `.contact-info-list`) fixing layout on `varuna-yatra.html`, `reviews.html`, and `medical-assist.html`.
   - Upgraded `varuna-yatra.html` and `reviews.html` to GSAP `3.15.1` + `ScrollToPlugin` and added `skip-link`, `scroll-progress`, and `id="main"`.
   - Cleaned stale branding (`index.html`, `about.html`, `cms-page.html`, `script.js`), replaced `your-domain.example` in `sitemap.xml` and `robots.txt`, and bumped asset cache-busters to `?v=11.0`.
