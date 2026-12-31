# Patch 012 — Java Regex Escape Fix & Zero-Overlap "On This Page" Menu

## Root Causes Fixed

1. **Maven Compilation Failure (`illegal escape character`):**
   - Fixed single-backslash regex escapes in `AdminDirectoryController.java` (lines 30, 32, 313) and `DirectoryMediaController.java` (line 30) to proper Java double-escaped literals (`\\.`, `\\+`, `\\s`, `\\-`).
   - Verified every string literal across all 58 Java files for valid Java escape sequences and balanced syntax.

2. **Zero-Overlap, Reliable "On This Page" Navigation Menu:**
   - Moved the "On this page" control to a compact floating pill in the bottom-left corner (mirroring the bottom-right WhatsApp/Call dock) that displays the live active section name and opens a clean popover ONLY when clicked — eliminating all right-side content overlap on desktop, tablet, and mobile.
   - Removed the conflicting duplicate anchor click handler between `initNavigation()` and `initSideRailNav()` in `website/script.js`.
   - Replaced `offsetTop` scroll-spy with accurate `getBoundingClientRect().top + window.scrollY` calculations so active section highlighting stays accurate past pinned GSAP ScrollTrigger decks.
   - Synced Care Explorer tab clicks (`Hospitals`, `Doctors`, `Specialities`, `Cost Guide`) with the menu state.

3. **Phone Number Validation Consistency:**
   - Updated both frontend (`pattern`, `portal.js`, `script.js`) and backend (`AdminDirectoryController`, `RequestDtos`, `UserDtos`, `AdminUserController`) phone patterns to support optional leading `(` for international formats like `(555) 123-4567` while strictly rejecting letters.
   - Bumped frontend cache-busters across all HTML files to `?v=12.0`.
