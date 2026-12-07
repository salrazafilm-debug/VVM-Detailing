1. Search Console > Pages > open each reason (esp. Alternate canonical 13, Redirect 3, Discovered 4, Blocked 1, noindex 1) > Export, send the URL lists.
2. After deploy: Sitemaps > submit https://www.vvmdetails.com/sitemap.xml.
3. URL Inspection > Request indexing for: /, /mobile-detailing-calvert-county-md, /mobile-detailing-chesapeake-beach-md, /mobile-detailing-prince-frederick-md, /full-factory-reset-calvert-county-md, /membership.
4. Vercel > Domains: set vvmdetails.com redirect to www as 308 (permanent).

## Q. Local details for the 6 town pages (needed so pages are truly different, not just the town name)
For each of Chesapeake Beach, North Beach, Prince Frederick, Huntingtown, Dunkirk, Owings, send by text:
1. Neighborhoods, streets, marinas, apartment complexes or businesses you have actually worked at (no house numbers, no customer names).
2. What cars you see most there (trucks, boats, SUVs, work vans...).
3. 1-3 real photos from a job in that town (OK to use? no license plates or house numbers).
4. Anything customers there ask about or struggle with (salt air, sand, tree sap, dirt roads, etc.).

## R. Recent Jobs (2026-12-07)
1. Supabase > SQL Editor > New query: paste ALL of supabase/RUN-THIS-update-2026-12-07.sql > Run.
2. Admin > Recent Jobs: add your first job (your own photos only; tick the privacy check) > PUBLISH.
3. Search Console > Sitemaps: add https://www.vvmdetails.com/jobs-sitemap.xml once the first job is live.

## S. Live Google rating (optional)
Vercel > Project > Settings > Environment Variables: GOOGLE_PLACES_API_KEY (Google Cloud key with "Places API (New)" on) and GOOGLE_PLACE_ID. Redeploy. The cards then show the live rating (never the count).
