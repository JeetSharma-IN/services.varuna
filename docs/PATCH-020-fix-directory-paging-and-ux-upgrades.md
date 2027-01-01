# Patch 020 — Hibernate 7 Paging Query Fix, GSAP Layout Sync & UX Upgrades

## Bugs Fixed
1. **Fixed Public Directory HTTP 500 on Spring Boot 4.2.1 / Hibernate 7 (`HospitalRepository`, `DoctorRepository`, `SpecialtyRepository`, `PublicDirectoryController`):**
   - Added explicit `countQuery` (without `order by` or `fetch`) to all three paged search queries.
   - Replaced the conflicting `@EntityGraph` + `left join` combo on `DoctorRepository.searchPublished` with clean `left join fetch` on `@ManyToOne` associations.
   - Replaced boolean parameter predicates with clean empty-string predicates (`:cityLower = ''`, `:qPattern = ''`) and added `@Transactional(readOnly = true)` on `PublicDirectoryController` and `AdminDashboardController`.
2. **Hardened Admin Account Deletion Guard (`UserRepository`, `AdminUserController`):**
   - Switched `countEnabledByRoleName` to a clean native SQL query over `app_users` + `user_roles` so Hibernate 7 never fails JPQL `@ElementCollection` join validation.
3. **Fixed GSAP ScrollTrigger Pin Offset Drift on `medical-assist.html` (`website/directory.js`):**
   - Added automatic `ScrollTrigger.refresh()` after `#featured-network` and `#care-directory` render dynamically so the pinned deck below stays aligned.
4. **Resilient Fallback & Reduced Network Calls (`website/directory.js`):**
   - Extended `/page` fallback to cover `5xx` responses as well as `404`/`405`, and reused featured-row totals for `#care-directory` tab count badges (cutting initial API calls from 5 to 3).

## UX Improvements
- **Shimmer Skeleton Loaders (`directory.js`, `directory.css`):** Smooth placeholder cards while loading featured rows and directory grids.
- **Smart Horizontal Scroll Arrows (`directory.js`, `directory.css`):** Left/Right arrows automatically disable at scroll boundaries.
- **Left-Gutter Jump Link (`medical-assist.html`):** Added `Top Network` link pointing to `#featured-network`.
- **Clean Session Logout & Admin Orders Pagination (`portal.js`):** Clears `currentUser` and `varuna-user` on sign-out, and paginates **All Orders & Leads** 25 at a time with **Show More**.
