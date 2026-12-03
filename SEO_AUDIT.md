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
