## 2026-12-03
- Canonicals, sitemap, robots, JSON-LD moved to www host.
## 2026-12-03 Phase 2
- privacy.html, terms.html: canonical and Open Graph tags added.
- index.html: loading="lazy" on 9 below-fold images.
## 2026-12-03 breadcrumbs
- Visible breadcrumb trail on hub, 6 town, 6 service pages, membership and gift cards; styled in styles.css (.crumbs).
## 2026-12-03 immersive redesign
- 13 town/service/hub pages: homepage-style hero collage, holographic title, starry stage, glass cards, Our Work photo grid (6) + collage (4) from real VVM photos, scattered per page. Alt text names the vehicle, never a town.
## 2026-12-03 legibility
- Town/service pages: darker hero overlay, dark shadows behind title/lede/body text, Title Case headings and service names, FREE / $25 OFF / WE COME badges stacked in one column.
- Town/service titles: service on line 1 (gold foil, one line), place on line 2 (electric-blue glow).
- Service pages: How Long It Takes section (times from server/catalog-static.js; boat and car wash have none, so none shown). Dirty/bigger vehicles note added.
- Service pages: What is Not Included (from add-on list), Before We Arrive (prep), Paint Enhancement starting at $775 coupe with final price confirmed on arrival.
## 2026-12-07 conversion + local update
- Homepage: title "Mobile Auto Detailing in Calvert County, MD | VVM Details"; new description (155 chars); "Based in CALVERT COUNTY (Located in Chesapeake Beach)" line; hero "Enter your Garage" -> "Text Us · 240-601-9451" opening a Text/Call sheet (public/contact-sheet.js, falls back to sms:); My Garage moved to a garage icon in the top bar; 3D benefit cards (FREE Travel, $25 OFF, WE COME, 5.0★) before Services.
- Town/service pages: same 3D benefit cards; place line styled like homepage DC/MD/VA; Text Us sheet; shorter Title Case descriptions with "Auto Detailing" and FREE Travel + $25 OFF; town titles "Mobile Auto Detailing in <Town>, MD | VVM Details"; hub title changed to avoid duplicating the homepage.
- New Lusby page (ZIP 20657): FREE travel (booking system estimate 28 min) but NOT in the $25 family area, so it shows $0 Deposit instead of $25 OFF.
- All titles <= 60 chars, descriptions <= 160.
## 2026-12-07 Recent Jobs
- New: admin > Recent Jobs tab (service, town, vehicle, date, description, up to 8 own photos, privacy check required to publish; edits to live jobs re-check it). Public pages /jobs and /jobs/<slug> in the town-page style, Article + BreadcrumbList JSON-LD with the business @id, links to the town and service pages, 404 for unknown jobs. /jobs is noindex until the first job is published. New sitemap /jobs-sitemap.xml (in robots.txt).
- Database: supabase/RUN-THIS-update-2026-12-07.sql (table job_posts, RLS on, server-only access).
- Sunderland and Friendship (Anne Arundel County) town pages; robots.txt blocks GPTBot and Google-Extended only; rating card reads Google live via /api/reviews when connected, never shows the count, links to the Google reviews.
- 2026-12-07: robots.txt fully open to all crawlers (owner decision); /api/ still blocked; both sitemaps listed.
- 2026-12-07: homepage hero order: "Best Mobile Detailing & Ceramic Coating" (small), CALVERT COUNTY (biggest), DC, MD, VA; Text Us / or Call Us two-line button; removed the duplicate "LOCAL TO Calvert County" pill.
- 2026-12-07: hero v4: CALVERT / COUNTY on two lines, solid gold and electric blue with hard 3D edge + glow; "Best Mobile Detailing & Ceramic Coating" under it; original LOCAL TO pill (pin icon) now reads DC, MD, VA in blue/yellow/red; Based in Chesapeake Beach, MD.
- 2026-12-07: hero v5: "Best Mobile Detailing & Ceramic Coating" moved to the top and enlarged (two balanced lines); CALVERT COUNTY still the biggest.
- 2026-12-07: hero v6: top white line restored to the original thin, wide-spaced eyebrow look (no bold, no extra shadows).
## 2026-12-07 cards + layout
- Gift card and membership coupon rebuilt in HTML/CSS from the owner's designs (black gift card with yellow/blue bands + fox logo; yellow coupon with $100+ OFF, See Details / Activate). Used on homepage, /membership and /gift-cards (gift page card shows the chosen amount). Logo: public/assets/vvm-fox.webp (from garage/vvm-logo-splash.png).
- Activate button opens a pop-up: book the Full Factory Reset and the membership activates automatically once complete.
- Removed the map poster + "Check my ZIP & book" section; Reviews moved above the Garage section; top-bar garage icon now scrolls to the Garage section (#garage) instead of the login page.
- 2026-12-07: homepage gift section = gift card image + GIFT NOW button that drops down the gift window; 5-Year Ceramic Coating seal on the coating card; Instagram poster in marketing/ (1080x1350, source HTML kept).
- 2026-12-07: fixed: homepage gift window (pricing, amounts, form) now stays hidden until GIFT NOW is tapped (CSS display rule was overriding the hidden attribute).
## 2026-12-07 prices
- All service prices +$40 (catalog, homepage cards, Engine Bay, SEO pages, tests). Homepage vs catalog checked: 15/15 match. Add-ons unchanged.
- NEXTDOOR code SQL added (supabase/RUN-THIS-nextdoor-code.sql).
- 2026-12-08: booking coupon box: any accepted code (discount codes like NEXTDOOR, membership, garage offers, coupons) shows a "Congrats! $X OFF - your coupon is now redeemed" pop-up (redeemedPopup in public/main.js). Referral codes keep their own thank-you pop-up.
- 2026-12-08: booking vehicle step: tap-a-make chips with brand logos (20 popular makes shown first; matching makes with logos while typing). Logos: 30 free CC0 SVGs from the simple-icons package in public/assets/makes (licence file included). Not used: StickPNG (its logo files carry usage restrictions). Mercedes-Benz, Lexus, GMC, Dodge have no free logo, so they show as text chips.
- 2026-12-08: owner-supplied logos for GMC, Lexus (emblem), Dodge, Mercedes-Benz added to the make chips (public/assets/makes/*.webp, 96px).
- 2026-12-08: make chip logos sit on a steel-blue tile with shadow (dark and silver logos both readable); extra contrast for Mercedes, Lexus, GMC.
- 2026-12-08: make chips: phone = one swipeable row (was a tall grid); tiles now warm cream with a thin gold ring (VVM neutral, not blue); brand logo also shown beside the vehicle name in the locked vehicle row and the checkout "Your booking" summary (vehicleLogo in main.js).
- 2026-12-08: make chips: logos in brand colours (SVG fills), owner-supplied Toyota (silver), Alfa Romeo and Land Rover added; silver/gold logos darkened for contrast.
- 2026-12-12: Christmas offer: homepage pop-up (first visit) + banner under the hero, "$50 OFF for the Christmas Season", Thank You saves code VVM50 on the device and auto-applies it to the booking (public/xmas.js). Shown only while VVM50 is active (checked via /api/coupon), hidden from 2027-01-01. Code: supabase/RUN-THIS-vvm50-code.sql or admin > Rewards.

## 2026-12-12 — Book Now rebuilt, Gloss Boost added
- Booking is now car first: brand logo, year, model, body type, then services with one price for that vehicle. Sticky total bar, step dots, calm static card (no blur).
- New service: Gloss Boost (one-step paint correction) $175 coupe / $200 sedan / $275 SUV / $350 truck and mini-van; two-step is quote only. Homepage card + listed in the business data. Old paint enhancement add-on removed.
- Two vehicles: $50 off automatically, on top of any other discount (checked on the server).

## 2026-12-12 (later) — New service cards, price cuts, Gloss Boost is an upgrade
- Homepage service cards rebuilt from the owner's concept (dark cards, photo fading under the title, soft glow edge, "Show prices" reveals prices on the body-type icons). Services section about 35% shorter on phones.
- Phone hero shortened and the Christmas banner made one row, so the $50 offer shows without scrolling.
- Prices: Headlight Restoration $135 (was $175); Paint Enhancement + Ceramic $715 / $790 / $890 / $1,140 (all -$100). Ceramic SEO page now says "From $715".
- Gloss Boost card removed from the homepage: it is an upgrade on the Full Factory Reset or Exterior Reset only (enforced on the server).
- Booking: optional sport trims (AMG, M, RS, SRT...), photos on services.
- Booking "Quick check" after Services (interior jobs): pet hair / stains (shampoo) / odor must each be answered Yes or No; Engine Bay deal $75 (save $60) with a Full Factory Reset; other extras under "Would you like to add?". Homepage Engine Bay card shows the $75 deal and is bookable as that add-on.
- 2026-12-26: online booking now reaches 1 hr 30 min away (was 1 hr 10). Travel fee: up to 1 hr $30, up to 1 hr 15 $35, up to 1 hr 30 $40 (free to 30 min, $20 to 45, $25 to 49 unchanged).
