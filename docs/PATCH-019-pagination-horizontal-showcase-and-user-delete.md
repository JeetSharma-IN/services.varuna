# Patch 019 — Server-Side Directory Pagination, Horizontal Showcase Rows, Account Delete & UI Polish

## Changes Included
1. **Server-Side Paginated & Filtered Public Directory (`12` per page + Show More):**
   - Added `GET /api/v1/public/hospitals/page`, `/doctors/page`, and `/specialities/page` supporting `page`, `size` (default `12`), `city`, `specialty`, and `q` directly in PostgreSQL (`HospitalRepository`, `DoctorRepository`, `SpecialtyRepository`, `PublicDirectoryController`).
   - Replaced the multi-row filter pill wall in `website/directory.js` & `directory.css` with compact **All Cities** and **All Specialities** dropdowns alongside debounced search and a **Show More (X remaining) ↓** button.
2. **Two Horizontal Scroll Showcase Rows on `medical-assist.html`:**
   - Added `#featured-network` directly under the intro section with Row 1 (**Verified Specialists**) and Row 2 (**Accredited Hospitals**) scrolling smoothly left-to-right with `←` / `→` buttons, touch swipe, and **View All →** links into `#care-directory`.
3. **Admin Account Deletion + Guardrails & Admin Directory Pagination:**
   - Added `DELETE /api/v1/admin/users/{id}` (`ADMIN`-only) with server-side self-delete protection and last-active-admin protection (also enforced on `PATCH /{id}/access`).
   - Added a **Delete** button with confirmation modal in **Team & Accounts** (`portal.js`), plus live search and 20-per-page **Show More** in the Admin **Hospitals & Doctors** table.
4. **Video Walkthrough Visual & Copy Polish:**
   - Removed `loading="lazy"` from hidden pinned GSAP `[data-deck-card]` slides on `index.html`, `medical-assist.html`, and `varuna-travels.html` so Slide 02 never renders blank.
   - Adjusted pinned deck ScrollTrigger offset (`top+=114`) in `website/script.js` so the deck counter never tucks under the floating header pill.
   - Replaced leftover *"bespoke luxury coordination"* copy on `index.html` with *"peaceful spiritual yatra coordination"*.
