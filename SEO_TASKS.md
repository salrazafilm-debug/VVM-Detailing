| ID | Pri | Phase | Task | Status | Evidence |
|---|---|---|---|---|---|
| P1-01 | Crit | 1 | URL inventory | Implemented | SEO_URL_INVENTORY.csv |
| P1-02 | Crit | 1 | Canonical/sitemap host mismatch | Implemented (verify live after deploy) | SEO_AUDIT.md D1; npm test and build pass |
| P1-03 | Crit | 1 | Search Console per-URL lists | Complete | 5 drilldown exports analysed, SEO_AUDIT.md |
| P1-04 | High | 1 | Resubmit sitemap, request indexing | Requires owner action | SEO_MANUAL_ACTIONS.md |
| P1-05 | Med | 1 | Apex redirect 307 to 308 | Requires owner action (optional) | |
| P2-01 | High | 2 | Metadata audit, all public pages | Complete | SEO_AUDIT.md Phase 2 section |
| P2-02 | High | 2 | Canonical and OG on privacy and terms | Implemented (build passes; live check pending deploy) | public/privacy.html, terms.html |
| P2-03 | Med | 2 | Lazy-load below-fold homepage images | Implemented (build passes; browser check pending) | public/index.html (9 imgs) |
| P2-04 | Med | 2 | Browser smoke test of changed pages | Not run (command denied) | |
| P2-05 | Med | 2 | Shrink 330-410 KB images | Not started | needs visual check |
| P2-06 | Owner | 2 | Breadcrumbs: visible or remove JSON-LD | Requires owner decision | |
| P2-07 | Med | 2 | Real Core Web Vitals (PageSpeed field data) | Not started | needs owner to run pagespeed.web.dev on home and one town page |
| P3-P8 | | 3-8 | Not started | Not started | |
| P2-08 | High | 2 | Preload first hero photo (LCP 7.7 s on mobile) | Implemented (re-test after deploy) | public/index.html preload link |
| P2-09 | High | 2 | Smaller hero photos (q_auto:eco, w_900) - LCP 5.4 s after preload | Implemented (owner to eyeball hero; re-test) | public/index.html |
| P2-10 | High | 2 | Serve 26 card/gallery photos at w_700 (PageSpeed: shown 310 px, sent 975 px; ~740 KiB savings) | Implemented (owner to eyeball; re-test) | public/index.html |
| P2-11 | High | 2 | Full image review: only 16 local images are referenced (rest of public/assets/*.jpg are unused). 4 before/after jpgs (1010 KB) converted to 560px WebP (291 KB) | Implemented (owner to eyeball) | public/index.html, public/assets/ba-*.webp |
| P2-12 | Low | 2 | Garage login images (login-desktop 400 KB, login-mobile 292 KB, splash 236 KB) and og-image 241 KB: noindex or share-only pages, not changed | Not started | |
| P2-13 | Low | 2 | ~30 unused large jpgs in public/assets (repo clutter, no speed effect) | Owner decision | |
| P2-14 | Med | 2 | Reach LCP 2.5 s (now 4.5 s): fonts and hero photo loading | Not started (owner satisfied for now) | |
| P2-06 | Owner | 2 | Breadcrumbs: visible trail added on all 15 SEO pages (matches BreadcrumbList data) | Implemented (screenshots checked at 390px; live check pending deploy) | scripts/build-seo-pages.py, public/styles.css |
| P3-01 | Crit | 3 | Audit service and location pages | Complete | SEO_AUDIT.md Phase 3 |
| P3-02 | High | 3 | Town pages 77-86% duplicate: rewrite each with real local content | Requires owner action (needs local details) | |
| P3-03 | High | 3 | Real project photos on town and service pages | Requires owner action (which photos fit which town, permission) | |
| P3-04 | High | 3 | Service pages: price factors, duration, preparation, exclusions from confirmed catalog | Not started | |
| P3-05 | Med | 3 | Service-area hub and internal links | Not started | |
| P3-06 | Med | 3 | Real customer quote on Prince Frederick page | Implemented (live check pending deploy) | scripts/build-seo-pages.py, styles.css |
| P3-07 | Med | 3 | Chesapeake Beach: real review/photo | Requires owner action (ask customer for Google review) | |
| P3-08 | High | 3 | Town/service pages restyled to homepage look (photo collage hero with slow zoom, holographic titles, starry stage, glass cards, 3D photo tiles) + 10 real work photos per page, varied per page | Implemented (screenshots checked phone+desktop; live check pending deploy) | scripts/build-seo-pages.py, public/styles.css |
| P3-04a | High | 3 | Service pages: How Long It Takes from booking system times + dirty/bigger vehicles note (owner approved) | Implemented (tests and build pass; live check pending deploy) | scripts/build-seo-pages.py |
| P3-04b | High | 3 | Service pages: not-included lines and customer prep list | Implemented (owner approved; live check pending deploy) | scripts/build-seo-pages.py |
| P3-04c | Med | 3 | Boat and car wash: text for quote, no booking times | Implemented (owner approved) | scripts/build-seo-pages.py |
| P4-01 | High | 4 | Stable business @id + WebSite entity in JSON-LD | Implemented (tests/build pass; validate in Rich Results Test after deploy) | public/index.html, scripts/build-seo-pages.py |
| P4-02 | High | 4 | Confirm exact Google Business Profile name, then match site schema | Requires owner action | |
| P4-03 | Med | 4 | AI training crawler preference (GPTBot, Google-Extended) | Requires owner decision | |
| P3-09 | High | 3 | Lusby town page (free travel, no $25 family discount) | Implemented (screenshots phone+desktop) | scripts/build-seo-pages.py |
| P3-10 | High | 3 | Conversion: Text/Call sheet, 3D benefit cards, garage icon, Based-in line, Auto Detailing titles/descriptions | Implemented (screenshots phone+desktop, no console errors) | public/index.html, public/contact-sheet.js, public/styles.css, scripts/build-seo-pages.py |
| P3-11 | Low | 3 | "5.0 on Google" perk card is hard-coded: update if the Google rating changes | Remaining concern | scripts/build-seo-pages.py, public/index.html |
| P3-12 | High | 3 | Sunderland (20689) and Friendship (20758, Anne Arundel County) pages: free travel, no $25 family discount | Implemented | scripts/build-seo-pages.py |
| P4-03 | Med | 4 | AI training crawlers blocked (GPTBot, Google-Extended); search/answer crawlers allowed | Implemented (owner approved 2026-12-07) | public/robots.txt |
| P4-04 | Med | 4 | Rating card: live Google rating via /api/reviews when GOOGLE_PLACES_API_KEY + GOOGLE_PLACE_ID are set in Vercel; never shows the count; links to Google reviews | Implemented; live data Requires owner action (Vercel env vars) | public/contact-sheet.js, scripts/build-seo-pages.py |
| P4-02 | High | 4 | GBP name confirmed by owner as real name ("VVM Mobile Detailing - Calvert County"); site schema already matches | Complete | |
| P5-01 | High | 5 | Recent Jobs publishing workflow (owner-approved, privacy gate) + public pages + jobs sitemap | Implemented (tests, build, local server: /jobs 200, unknown job 404, sitemap valid, no console errors). Needs owner: run RUN-THIS-update-2026-12-07.sql | server/job-posts.js, app/jobs/*, app/api/jobs/admin, app/jobs-sitemap.xml, app/garage-admin.js |
| P5-02 | Med | 5 | Live Google rating: set GOOGLE_PLACES_API_KEY and GOOGLE_PLACE_ID in Vercel | Requires owner action | server/handlers/reviews.js |
