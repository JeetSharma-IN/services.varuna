# Patch 013 — Auto-Opening Bottom-Left Dock Everywhere & Full-Repo Audit

## Changes Included

1. **Auto-Opening Bottom-Left "On This Page" Dock on All 14 Public Pages:**
   - Standardized the bottom-left dock header markup (with dedicated **Auto** scroll toggle and **Close (`✕`)** button) across all 14 public pages (`index.html`, `varuna-travels.html`, `medical-assist.html`, `varuna-yatra.html`, `hospitals.html`, `doctors.html`, `specialities.html`, `patient-journey.html`, `reviews.html`, `about.html`, `partners.html`, `contact.html`, `privacy.html`, `cms-page.html`).
   - On desktop/tablet (`>= 900px`), scrolling past `90px` smoothly opens the bottom-left dock so visitors immediately notice the section navigation and live active highlight, then automatically tucks back into the compact pill ~2.4s after scrolling stops (stays open while hovered or pinned by click).
   - Clicking **Auto / Off** toggles scroll auto-open (persisted in `localStorage`); clicking **✕** closes it immediately and pauses auto-open so it never fights user intent.
   - On mobile (`< 900px`), instead of covering the viewport, the bottom-left pill plays a one-time subtle gold border pulse on first scroll, and stacks cleanly above the bottom WhatsApp/Call dock at `<= 760px` with zero collision at any screen width.

2. **Admin Portal & Security Header Polish:**
   - Trimmed optional email/phone/image fields in `website/portal/portal.js` modals to prevent whitespace validation errors.
   - Replaced native browser `alert()` popups in the admin console with clean non-blocking `showToast()` notifications.
   - Updated `website/_headers` and `ops/nginx-security.conf` CSP origins to `https://services-varuna-api.onrender.com`.
   - Bumped all HTML stylesheet/script cache-busters to `?v=13.0` so browsers immediately load the latest assets on every page.
