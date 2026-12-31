# Patch 018 — Frameless Left-Gutter Editorial Section Index (Responsive Multi-Device)

## Changes Included
1. **Desktop (`>= 1280px`) Frameless Left-Gutter Index (`website/styles.css`, `website/script.js`):**
   - Sits directly on the page's left margin with zero box, card, border, or shadow — using the empty desktop gutter cleanly.
   - Displays every page section with a sleek horizontal indicator line (`10px`–`12px` muted when inactive; expands to `20px`–`22px` bold Varuna Crimson when active).
   - Reserves a symmetrical side gutter on `1280px–1539px` (`--wrap: min(1180px, calc(100% - 280px))`) and full `1220px` width on `>= 1540px` so text never touches or overlaps page content at any desktop resolution.
   - Automatically detects dark bands (`.home-hero`, `.inner-hero`, `.legacy-section`, `.cta-band`, `.site-footer`) via `syncContrastTone()` and switches to high-contrast light text + gold active indicator when floating over dark backgrounds.
2. **Tablet & Mobile (`< 1280px`) Seamless Fallback:**
   - Automatically collapses into the sleek 36px bottom-left click-only pill and compact popover so narrow screens keep full content width with zero overlap.
3. **Cache-Buster:** Bumped all 19 HTML files to `?v=18.0`.
