# SEO Audit (Phase 1) - 2026-12-03
Checkpoint: git tag `seo-checkpoint-2026-12-03` (rollback: `git revert` the SEO commit).
## Search Console (export 2026-11-29): 22 not indexed / 16 indexed
- Alternate page with canonical: 13 | Page with redirect: 3 | noindex: 1 | Blocked by robots.txt: 1 | Discovered-not-indexed: 4 | Crawled-not-indexed: 0
- URL lists per category NOT supplied yet (owner action, see SEO_MANUAL_ACTIONS.md).
## Confirmed defect D1 (fixed in code)
Live site: apex vvmdetails.com -> 307 -> www.vvmdetails.com. But every canonical, sitemap URL and robots Sitemap line said the apex. Canonical pointed at a redirecting URL, which explains "Page with redirect" and "Alternate page with canonical" and slows indexing.
Fix: all canonicals, og:url, JSON-LD, sitemap, robots now use https://www.vvmdetails.com (build-seo-pages.py BASE too).
## Verified OK
- 18 sitemap URLs all return 200 on www; unknown paths return real 404 (noindex page).
- /garage, /garage-admin, /client-login have noindex,nofollow (intended). /api/ disallowed in robots.txt (intended; likely the 1 "blocked" URL).
- .html SEO slugs 308-redirect to clean URLs (intended; likely the 3 redirect URLs).
## Open / needs data
- Apex->www is 307 (temporary); owner can make it 308 in Vercel Domains.
- 13 "alternate canonical" URLs unidentified (probably apex/.html variants); need the list.
- Brief says vvmdetails.com; live primary is www. Confirm Search Console property type (Domain vs URL-prefix).

## Drilldown exports (2026-12-03) - confirmed per URL
- Alternate canonical (13): all www URLs whose canonical pointed at the apex (the D1 defect). Fixed in code; expect them to clear after recrawl.
- Redirect (3): http://vvmdetails.com/, http://www.vvmdetails.com/ (http->https, intended), and /services-store/p/exterior-reset (old Squarespace path, intended redirect).
- Discovered, not indexed (4): /gift-cards, /membership, /privacy.html, /terms.html. Google has never crawled them (last crawled 1969). Sitemap now lists www versions; resubmit sitemap.
- noindex (1): https://www.vvmdetails.com/cart, last crawled 2026-05-07 (old URL, see checks below).
- Blocked by robots.txt (1): https://r.mail.vvmdetails.com/ - email-tracking subdomain, not the website. Leave as is.

## Phase 2 audit (2026-12-03)
- Titles: unique on all 21 public pages. Descriptions: present on all. Index title lacks brand ("Mobile Detailing Chesapeake Beach & Calvert County, MD") - left as is (owner decision, Phase 3).
- JSON-LD: all blocks parse. Service/FAQPage/BreadcrumbList on 15 SEO pages, AutoWash on home.
- BreadcrumbList JSON-LD exists on SEO pages but the pages show no visible breadcrumbs. Google expects visible matching breadcrumbs, so this is a design decision for the owner (not changed).
- Privacy/terms lacked canonical and OG tags - fixed.
- 9 homepage images below the fold lacked loading="lazy" - fixed (logo kept eager).
- Largest images 330-410 KB (jpg/webp in public/assets). Not changed: needs visual check before re-encoding. Candidate for P2-05.

## PageSpeed mobile (2026-12-03, Moto G Power, slow 4G)
Score 96. FCP 1.7 s (good). LCP 7.7 s (poor, target 2.5). TBT 160 ms. CLS 0. Speed Index 4.2 s.
Tested URL not stated in the screenshots - owner to confirm.
- LCP: homepage hero uses four CSS background photos above the fold, found late by the browser. Fix started: preload the first hero photo (P2-08). Re-test after deploy.
- Lazy-loaded images are all below the first screen, so they are not the LCP cause.
- Improve image delivery: 833 KiB savings; largest local files 330-410 KB (P2-05).
- Render-blocking requests: 450 ms (Google Fonts CSS). Not changed yet.

Live PageSpeed after preload deploy (2026-12-03 4:38 PM): LCP 5.4 s (was 7.7), FCP 1.6 s, TBT 0 ms, CLS 0, Speed Index 4.2 s. Hero 4 photos total ~930 KB; now served at w_900 eco (~half). A width cap alone did not help (sources already ~1000 px) - tested and reverted.

PageSpeed desktop image delivery: photos 975-1050 px sent, shown 310-651 px; est. savings 740 of 1024 KiB. Sample check: f250 239 KB -> 128 KB, boat 186 KB -> 104 KB at w_700. Collage (shown 651 px) and local before/after jpgs not changed.

## Image review (2026-12-03)
Referenced local images: 16. Cloudinary (36 on home) now: hero 4 at eco w_900, 26 cards/gallery at w_700, collage and others unchanged. Before/after jpgs -> 560x700 WebP: 1010 KB -> 291 KB. Not changed: collage (shown 651 px), local banner/map (lazy), garage login images, og-image.

PageSpeed mobile after image work (2026-12-03, owner-reported): FCP 1.7 s, LCP 4.5 s (was 7.7 -> 5.4 -> 4.5). Owner accepts for now; target 2.5 s not yet met. Remaining levers: font loading (390 ms render-blocking), 4 hero photos loading at once.

## Phase 3 audit (2026-12-03): service and location pages
Pages: 1 hub, 6 town, 6 service (+ membership, gift cards). Word counts 353-532 each (main text only).
- D2 (confirmed): the 6 town pages are 77-86% identical word for word (avg 0.83). Unique parts are only 3 short paragraphs (about, near, angle). Service list, How it works, FAQ and CTA are shared. Matches the brief's warning: do not make city pages by changing the town name.
- D3 (confirmed): none of the 15 pages shows a project photo (only the logo).
- Verified town data available in the system: ZIP, free-travel family area (20732, 20714, 20639, 20736, 20754, 20678), $25 off. Drive times in travel-zips.json are estimates, not published.
- Not verified, not to be invented: neighborhoods, landmarks, typical vehicles per town, real local jobs/photos. Need owner input (SEO_MANUAL_ACTIONS.md, item Q).
- Homepage: H1 "Mobile car detailing in Calvert County, Maryland, serving DC, MD, VA" OK; no aggregateRating markup (good, avoids self-serving review stars); title has no brand name (low priority).
- Home address (3412 Hillside Pl) is in server/travel.js only; never published. Keep it that way.
Plan: (1) owner supplies real local details + photos, (2) rewrite each town page with its own sections, (3) add a real photo strip per page, (4) service pages: add price factors, duration, preparation, inclusions/exclusions from confirmed catalog, (5) service-area hub improvements.

- 2026-12-03: Prince Frederick page now shows a short quote from a real public Google review (Trent C., verbatim visible text only, no review markup). Chesapeake Beach text message NOT used (private SMS, no permission); owner to ask that customer for a Google review instead.

- 2026-12-03: North Beach page now shows a quote from a real public Google review (Kim S., full text as shown on Google).

## Phase 4 start + visibility reality check (2026-12-07)
- Owner pasted an AI assessment saying site: returned nothing. Not reliable: Search Console export showed 16 pages indexed (2026-11-29). Our search tool cannot run Google site: queries, so it proves nothing either way.
- Web search for "mobile car detailing Calvert County MD" surfaces competitors: Calvert Mobile Detailing (Owings, claims 200+ reviews, own multi-page site), Butler Auto Detailing (Calvert Chamber member), Sterling Automotive Detailing. VVM did not appear in that search tool (not Google).
- Implemented: stable business @id (https://www.vvmdetails.com/#business) on home JSON-LD; WebSite entity; service/town pages' provider uses the same @id.
- OPEN: schema name is "VVM Mobile Detailing - Calvert County" (alt "VVM Details"). Must match the Google Business Profile name exactly. Owner to confirm exact GBP name before changing.
- OPEN: owner preference on AI training crawlers (GPTBot, Google-Extended) not yet given. robots.txt currently allows everything.
