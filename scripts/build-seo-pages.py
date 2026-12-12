#!/usr/bin/env python3
"""Builds the local SEO pages (Calvert County hub, town pages, service pages) into public/, plus sitemap.xml and
scripts/seo-slugs.json (read by next.config.mjs for clean URLs).

Run from the repo root:  python3 scripts/build-seo-pages.py

Copy rules (so the pages stay honest): only say what the site and terms already say. No prices (they change in Square
and are shown live in the booking), no invented local facts, no review numbers. Edit the data below, then run it again.
"""
import html, json, datetime, os

BASE = 'https://www.vvmdetails.com'
PHONE_DISPLAY, PHONE_TEL = '(240) 601-9451', '+12406019451'
EMAIL = 'vvm.detailing@gmail.com'
TODAY = datetime.date.today().isoformat()
OUT = os.path.join(os.path.dirname(__file__), '..', 'public')

esc = html.escape

# ---------- the six towns on the Calvert County map (same ZIPs as FAMILY_ZIPS in server/travel.js) ----------
TOWNS = [
    dict(slug='mobile-detailing-chesapeake-beach-md', name='Chesapeake Beach', zip='20732',
         near='Chesapeake Beach is our home base, so travel here is always free.',
         about='Chesapeake Beach is a bayfront town in Calvert County, and it is where VVM Mobile Detailing is based. We know the streets, the driveways and the docks, and we can usually fit you in quickly.',
         angle=('Cars and boats', 'Keep a boat at a dock or marina nearby? Ask us about boat detailing. We come to your dock, marina or driveway, and every boat is quoted by text or email.')),
    dict(slug='mobile-detailing-north-beach-md', name='North Beach', zip='20714',
         near='North Beach is inside our Calvert County family area, so travel is free.',
         about='North Beach is a small bayfront town in Calvert County, just up the road from our home base in Chesapeake Beach. If you live in or around North Beach, we come straight to your driveway.',
         quote=('Bruce with VVM Details did an AMAZING job detailing my Equinox. He was thorough, took his time and didn\u2019t miss a spot. Such a nice guy. I highly recommend VVM Details and will definitely use him again.', 'Kim S.'),
         angle=('Beach days, clean car', 'Sand and dirt find their way into carpets and seats. The Interior Reset is a deep clean of the dash, seats, carpets, vents, door jambs and pedals, finished with a fresh scent.')),
    dict(slug='mobile-detailing-prince-frederick-md', name='Prince Frederick', zip='20678',
         near='Prince Frederick is inside our Calvert County family area, so travel is free.',
         about='Prince Frederick is the county seat of Calvert County. We bring a full mobile detailing service to homes and workplaces in Prince Frederick, so you do not have to give up your day to get your vehicle looking new.',
         quote=('Couldn\u2019t be happier with the results! Brought my Ram 2500 in for a 2-step paint correction and rock chip repair on the front bumper, and the difference is night and day.', 'Trent C.'),
         angle=('Daily drivers', 'Vehicles that work hard collect road film and interior mess fast. The Full Factory Reset cleans the whole vehicle in one visit, and the free 3-month ceramic sealant helps it stay cleaner longer.')),
    dict(slug='mobile-detailing-huntingtown-md', name='Huntingtown', zip='20639',
         near='Huntingtown is inside our Calvert County family area, so travel is free.',
         about='Huntingtown is a community in northern Calvert County. We come to your driveway in Huntingtown, so you can keep your day.',
         angle=('Family vehicles', 'SUVs, trucks and minivans take a beating inside. We offer pet hair removal, seat shampoo and stain removal add-ons with the Interior Reset or the Full Factory Reset.')),
    dict(slug='mobile-detailing-dunkirk-md', name='Dunkirk', zip='20754',
         near='Dunkirk is inside our Calvert County family area, so travel is free.',
         about='Dunkirk is a community in northern Calvert County. VVM Mobile Detailing comes to Dunkirk for full details, exterior washes, interior cleans, ceramic coating and more.',
         angle=('Trucks and commuters', 'The Exterior Reset is a hand wash with iron and clay decontamination, finished with a free ceramic sealant and tire shine. For lasting protection, ask about our 5 year ceramic coating.')),
    dict(slug='mobile-detailing-lusby-md', name='Lusby', zip='20657', family=False,
         near='Lusby is within our free travel range (up to 30 minutes from our home base), so travel is free.',
         about='Lusby is in southern Calvert County, home to Cove Point and close to Solomons. We come to your driveway or workplace in Lusby, so you can keep your day.',
         angle=('Near the bay', 'Road film and bay air dull paint over time. The Exterior Reset is a hand wash with iron and clay decontamination, finished with a free ceramic sealant that helps the paint stay cleaner longer.')),
    dict(slug='mobile-detailing-sunderland-md', name='Sunderland', zip='20689', family=False,
         near='Sunderland is within our free travel range (up to 30 minutes from our home base), so travel is free.',
         about='Sunderland is a community in northern Calvert County, close to Huntingtown and Owings. We come to your driveway or workplace in Sunderland, so you can keep your day.',
         angle=('Long-lasting protection', 'Our Paint Enhancement + 5 Year Ceramic Coating brings back the gloss and protects the paint for years. It is a full-day, exterior-only service done at your home.')),
    dict(slug='mobile-detailing-friendship-md', name='Friendship', zip='20758', family=False, county='Anne Arundel County',
         near='Friendship is within our free travel range (up to 30 minutes from our home base), so travel is free.',
         about='Friendship is a community in southern Anne Arundel County, just north of the Calvert County line and a short drive from our home base in Chesapeake Beach.',
         angle=('Pets and kids', 'Pet hair removal, stain shampoo and odor removal can be added to an Interior Reset or a Full Factory Reset, so the inside feels new again.')),
    dict(slug='mobile-detailing-owings-md', name='Owings', zip='20736',
         near='Owings is inside our Calvert County family area, so travel is free.',
         about='Owings is a community in northern Calvert County. We offer mobile detailing in Owings, from a fresh interior clean to a full-day paint enhancement and ceramic coating.',
         angle=('Older vehicles, new look', 'Foggy, yellow headlights make a vehicle look tired and are harder to see by at night. Our Headlight Restoration sands, polishes and seals them. Add it to any detail.')),
]

# ---------- services ----------
SERVICES = [
    dict(slug='full-factory-reset-calvert-county-md', short='The Full Factory Reset', title='Full Car Detail in Calvert County, MD',
         h1='The Full Factory Reset: Full Car Detail in Calvert County',
         desc='Full Auto Detailing, Inside and Out, with a FREE 3-Month Ceramic Sealant. We Come to You in Calvert County, MD. FREE Travel + $25 OFF Locally.',
         lede='Our most popular service: the interior and the exterior together, plus a free ceramic sealant, all done at your home or work in Calvert County.',
         includes=['<b>Interior and exterior</b> detailed in one visit', '<b>PH-balanced handwash</b> and full decontamination', '<b>FREE 3-month ceramic sealant</b>, which beats wax', '<b>Tire shine</b> and see-through glass', 'Save versus booking the interior and the exterior separately'],
         who='Everyone who wants the whole vehicle done at once. It is the best value of our services, and a good way to reset a vehicle that has not been detailed in a while.',
         faq=[('Is the ceramic sealant really free?', 'Yes. The Full Factory Reset includes a free ceramic sealant that lasts about 3 months. It is not the same as our 5 year ceramic coating, which is a separate service.'),
              ('Can I add things to the Full Factory Reset?', 'Yes. Pet hair removal, seat shampoo, stain removal and odor removal can be added, and so can Engine Bay Detail or Headlight Restoration.'),
              ('How long does it take?', 'It depends on the size and condition of the vehicle. The booking page shows the estimated time for your size before you pick a day.')]),
    dict(slug='interior-car-detailing-calvert-county-md', short='Interior Reset', title='Interior Car Detailing in Calvert County, MD',
         h1='Interior Car Detailing in Calvert County, MD',
         desc='Interior Auto Detailing at Your Door in Calvert County, MD: Seats, Carpets, Dash and Vents. FREE Travel + $25 OFF Locally. Book Online.',
         lede='A deep clean on every surface inside your vehicle, done where you park it in Calvert County.',
         includes=['A deep clean on <b>every surface</b>', '<b>Nano ceramic</b> on interior plastics', 'Dash, seats, carpets, vents, door jambs and pedals', 'Finished with a <b>fresh scent</b>', 'Add-ons: pet hair removal, seat shampoo, stain removal, odor removal'],
         who='Pet owners, parents, anyone who eats in the car, and anyone who is tired of looking at the mess. We will tell you the price before we start any add-on.',
         faq=[('What should I do before you arrive?', 'Please remove all personal belongings and any items from your vehicle so we can complete the detail.'),
              ('Do add-ons cost extra?', 'Yes. Pet hair removal, seat shampoo, stain removal and odor removal cost extra and depend on condition. We tell you the price before we start any add-on.'),
              ('Do you do the outside too?', 'Yes. Book the Exterior Reset as well, or choose the Full Factory Reset to get both for less.')]),
    dict(slug='mobile-car-wash-calvert-county-md', short='Exterior Reset', title='Mobile Car Wash in Calvert County, MD',
         h1='Mobile Car Wash and Exterior Detail in Calvert County',
         desc='Mobile Car Wash at Your Door in Calvert County, MD: Hand Wash, Clay Decon and a FREE Ceramic Sealant. FREE Travel + $25 OFF Locally.',
         lede='A careful hand wash and decontamination for the outside of your vehicle, at your door in Calvert County.',
         includes=['<b>Pre-wash</b>, PH-balanced foam and hand wash', 'Full <b>iron and clay</b> decontamination', 'Emblems, windows and tires cleaned', 'Finished with a <b>free ceramic sealant</b> and tire shine'],
         who='Anyone who wants a deeper clean than a drive-through wash, and a paint surface that is protected and easier to keep clean.',
         faq=[('How is this different from a car wash?', 'We wash by hand and decontaminate the paint with iron remover and clay, which lifts what a normal wash leaves behind. It finishes with a ceramic sealant and tire shine.'),
              ('Will you wash my vehicle in the rain?', 'If rain, storms or extreme weather make it unsafe or unsuitable to work, we will contact you to reschedule at no charge. Covered or garage space is welcome.'),
              ('Can I get the inside done too?', 'Yes. The Full Factory Reset does the interior and the exterior together.')]),
    dict(slug='ceramic-coating-calvert-county-md', short='Paint Enhancement + Ceramic Coating', title='Ceramic Coating in Calvert County, MD',
         h1='Ceramic Coating and Paint Correction in Calvert County, MD',
         desc='Paint Enhancement + 5-Year Ceramic Coating at Your Door in Calvert County, MD. From $715. FREE Travel + $25 OFF Locally.',
         lede='Paint enhancement and a 5 year ceramic coating, applied by hand in Calvert County. It is a full-day, exterior-only service.',
         includes=['Full <b>wash and decontamination</b>', '<b>One-step paint correction</b> to remove most swirls and defects (two-step available for older vehicles or more severe condition)', 'Panel prep so the coating bonds directly to the paint', '<b>5 year ceramic coating</b>, applied by hand, panel by panel', 'A final walkthrough where we review every step with you'],
         who='Anyone who wants lasting protection and a deep, mirror-like gloss. Because the coating locks in whatever is under it, we always correct the paint first.',
         faq=[('What is paint enhancement?', 'Paint enhancement, also called paint correction, is the step that makes your paint look new again. We use a machine polisher and professional compounds to carefully level a microscopic layer of clear coat, which removes swirl marks, fine scratches and haze.'),
              ('How long does a ceramic coating last?', 'Ours is a 5 year coating. Wax lasts weeks to a few months, and our free sealant lasts about 3 months.'),
              ('Is a ceramic coating scratch-proof?', 'No. It makes your vehicle easier to keep clean and helps protect the paint, but it is not scratch-proof and still needs regular washing. A scratch that goes through the clear coat cannot be polished out, and we will tell you what is realistic for your paint.')]),
    dict(slug='headlight-restoration-calvert-county-md', short='Headlight Restoration', title='Headlight Restoration in Calvert County, MD',
         h1='Headlight Restoration in Calvert County, MD',
         desc='Headlight Restoration at Your Door in Calvert County, MD: Foggy, Yellow Lights Sanded, Polished and Sealed. FREE Travel + $25 OFF Locally.',
         lede='Foggy, yellow headlights restored to a clear, new look, done at your home or work in Calvert County.',
         includes=['We <b>sand, polish and seal</b> the headlights', 'Restores the new look and the <b>clarity at night</b>', 'Finished with a fresh layer of <b>2K clear coat</b> and <b>ceramic protection</b>', 'Easy to add to any detail'],
         who='Vehicles that are about 5 to 10+ years old, where the headlight lenses have turned cloudy or yellow.',
         faq=[('Can I add headlights to another service?', 'Yes. You can book Headlight Restoration on its own or add it to another service.'),
              ('How do I see the price?', 'The booking page shows the current price for Headlight Restoration before you pick a day.')]),
    dict(slug='boat-detailing-calvert-county-md', short='Boat Detailing', title='Boat Detailing in Calvert County, MD',
         h1='Boat Detailing in Calvert County, MD',
         desc='Mobile Boat Detailing at Your Dock, Marina or Driveway in Calvert County, MD. Every Boat Is Quoted. Text (240) 601-9451 for a FREE Quote.',
         lede='Your boat gets the VVM treatment too. We come to your dock, marina or driveway in Calvert County and bring the shine back.',
         includes=['We come to your <b>dock, marina or driveway</b>', 'Every boat is different, so every job is <b>quoted</b>', 'Text or email us a few details and photos to get started'],
         who='Boat owners around Calvert County who would rather spend the day on the water than scrubbing the deck.',
         faq=[('How do I get a boat detailing quote?', f'Text us at {PHONE_DISPLAY} or email {EMAIL}. Boats are quoted because every boat is different.'),
              ('Where do you work?', 'At your dock, marina or driveway, wherever the boat is kept in Calvert County.')]),
]

HUB = dict(slug='mobile-detailing-calvert-county-md', name='Calvert County')

# ---------- shared pieces ----------
TOWN_LINKS = ''.join(f'<a href="/{t["slug"]}">{t["name"]}</a>' for t in TOWNS)


def tag(slug):
    return f'{BASE}/{slug}'


def head(title, desc, slug, jsonld):
    ld = ''.join(f'<script type="application/ld+json">{json.dumps(j, separators=(",", ":"), ensure_ascii=False)}</script>\n' for j in jsonld)
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{tag(slug)}">
<meta name="theme-color" content="#e9b3b3">
<meta property="og:type" content="website">
<meta property="og:site_name" content="VVM Details">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{tag(slug)}">
<meta property="og:image" content="{BASE}/assets/og-image.png">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Montserrat:ital,wght@1,700;1,800;1,900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
{ld}<script>window.va=window.va||function(){{(window.vaq=window.vaq||[]).push(arguments)}}</script>
<script defer src="/_vercel/insights/script.js"></script>
</head>
<body class="seo-page seo-x">
'''


def top():
    return '''<header class="legal-top">
  <a href="/" class="brand"><img src="/assets/logo.jpg" alt="VVM Details fox logo"><span>VVM Details</span></a>
  <a href="/" class="legal-back">&larr; Back to site</a>
</header>
'''


def foot():
    return f'''<footer class="footer legal-foot">
  <div class="foot-inner">
    <p class="foot-brand">VVM Details</p>
    <p class="foot-area">Local to Calvert County, MD &middot; Serving DC, MD &amp; VA</p>
    <div class="foot-contact">
      <a class="foot-pill" href="tel:{PHONE_TEL}">Call or text {PHONE_DISPLAY}</a>
      <a class="foot-pill" href="mailto:{EMAIL}">{EMAIL}</a>
    </div>
    <nav class="foot-areas" aria-label="Areas we serve"><span>Mobile detailing in</span> {TOWN_LINKS}</nav>
    <nav class="foot-links" aria-label="Footer"><a href="/">Home</a><a href="/#services">Services</a><a href="/#book">Book Now</a><a href="/jobs">Recent Jobs</a><a href="/membership">Membership</a><a href="/gift-cards">Gift Cards</a><a href="/terms.html">Terms</a><a href="/privacy.html">Privacy Policy</a></nav>
    <p class="foot-copy">&copy; <span id="yr"></span> VVM Details. All rights reserved.</p>
  </div>
</footer>
<script>document.getElementById('yr').textContent=new Date().getFullYear()</script>
<script src="/contact-sheet.js" defer></script>
<script>(function(){{var els=document.querySelectorAll('.reveal');if(!('IntersectionObserver' in window)){{els.forEach(function(e){{e.classList.add('in')}});return}}var io=new IntersectionObserver(function(es){{es.forEach(function(e){{if(e.isIntersecting){{e.target.classList.add('in');io.unobserve(e.target)}}}})}},{{rootMargin:'0px 0px -8% 0px'}});els.forEach(function(e){{io.observe(e)}})}})()</script>
</body>
</html>
'''


# Real VVM work photos (homepage Our Work). Alt text describes the vehicle only, never a town or a customer.
CLD = 'https://res.cloudinary.com/kwsr06pq/image/upload/f_auto,q_auto,w_700/vvm/'
CLD_HERO = 'https://res.cloudinary.com/kwsr06pq/image/upload/f_auto,q_auto:eco,w_900/vvm/'
PHOTOS = {
    'black-ford-f250-front': 'Lifted Ford F-250, freshly washed', 'black-ford-f250-side': 'Lifted Ford F-250 side profile, freshly washed',
    'black-lexus-is-front': 'Black Lexus IS front end after a detail', 'black-lexus-is-on-grass': 'Black Lexus IS with a deep gloss finish',
    'black-mini-cooper-front': 'Mini Cooper S after a full detail', 'boat-cruiser-at-dock': 'Cabin cruiser at the dock after detailing',
    'boat-interior-console': 'Boat helm and console, clean and detailed', 'engine-bay-detail': 'Clean, dressed engine bay',
    'mercedes-c-class-interior': 'Mercedes interior, cleaned and conditioned', 'red-audi-tt-side': 'Red Audi TT with a deep gloss finish',
    'red-audi-tt-sunset-side': 'Red Audi TT at sunset after a detail', 'red-audi-tt-wheel': 'Red Audi TT wheel and tail light, detailed',
    'red-black-mercedes-amg-interior': 'Mercedes AMG red and black leather interior, detailed', 'red-interior-seats': 'Red leather seats, cleaned and conditioned',
    'red-toyota-camry-interior': 'Red leather Camry interior after a deep clean', 'red-toyota-engine-bay': 'Toyota Tundra engine bay after detailing',
    'sea-hunt-boat-at-dock': 'Center console boat on a lift, detailed', 'uploads/headlight-after': 'Clear headlight after restoration',
    'wheel-washing-action': 'Hand washing a wheel', 'white-leather-seats': 'White leather seats, cleaned and conditioned',
    'white-lexus-is-front': 'White Lexus IS front, freshly detailed', 'white-lexus-is-side': 'White Lexus IS side profile after a detail',
    'white-mercedes-c-class-front': 'White Mercedes C-Class front after a detail', 'white-toyota-camry-front': 'White Toyota Camry, freshly detailed',
}
PHOTO_KEYS = list(PHOTOS)


def pick(i, n=10):
    # A different run of photos for each page (wraps around the library). First 4 = hero collage, rest = gallery.
    k = len(PHOTO_KEYS)
    return [PHOTO_KEYS[(i * 7 + j * 5) % k] for j in range(n)]


# Photos that match a service go first on that service page.
SERVICE_PHOTOS = {
    'boat-detailing-calvert-county-md': ['sea-hunt-boat-at-dock', 'boat-cruiser-at-dock', 'boat-interior-console', 'white-lexus-is-front'],
    'interior-car-detailing-calvert-county-md': ['red-black-mercedes-amg-interior', 'white-leather-seats', 'mercedes-c-class-interior', 'red-toyota-camry-interior'],
    'headlight-restoration-calvert-county-md': ['uploads/headlight-after', 'white-lexus-is-front', 'black-lexus-is-front', 'white-toyota-camry-front'],
    'ceramic-coating-calvert-county-md': ['black-lexus-is-on-grass', 'red-audi-tt-sunset-side', 'white-lexus-is-side', 'black-mini-cooper-front'],
    'mobile-car-wash-calvert-county-md': ['wheel-washing-action', 'black-ford-f250-side', 'white-mercedes-c-class-front', 'red-audi-tt-side'],
    'full-factory-reset-calvert-county-md': ['white-mercedes-c-class-front', 'red-interior-seats', 'black-lexus-is-front', 'white-leather-seats'],
}


def photos_for(slug, i):
    first = SERVICE_PHOTOS.get(slug, [])
    rest = [p for p in pick(i, 24) if p not in first]
    return (first + rest)[:10]


def collage(photos):
    tiles = ''.join(f'<div class="tile t{j + 1}" style="--img:url({CLD_HERO}{p})"></div>' for j, p in enumerate(photos[:4]))
    return f'<div class="collage" aria-hidden="true">{tiles}</div>'


def work_strip(photos):
    figs = ''.join(f'<figure class="seo-shot reveal" style="--d:{j * 70}ms"><img src="{CLD}{p}" alt="{esc(PHOTOS[p])}" width="700" height="875" loading="lazy" decoding="async"></figure>' for j, p in enumerate(photos[4:10]))
    return f'<section class="seo-work"><p class="seo-kicker">Real VVM Work</p><h2 class="seo-holo">Fresh Off the Detail</h2><div class="seo-shots">{figs}</div><a class="seo-more" href="/#work">See more of our work &rarr;</a></section>\n'


SMALL = {'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'vs', 'is', 'with'}


def tc(text):
    # Title Case for headings: capitalise every word except small joining words (first and last always capitalised).
    words = text.split(' ')
    out = []
    for i, w in enumerate(words):
        core = w.strip('.,:;!?')
        if not core or any(c.isdigit() for c in core) or any(c.isupper() for c in core[1:]):
            out.append(w); continue
        if core.lower() in SMALL and 0 < i < len(words) - 1:
            out.append(w.lower()); continue
        out.append(w[:1].upper() + w[1:])
    return ' '.join(out)


# ---------- perks: the 3D benefit cards (same markup on the homepage) ----------
GOOGLE_REVIEWS = 'https://maps.google.com/?cid=16030460175094998343'
ICON = {
    'car': '<path d="M5 15l1.6-4.6A2 2 0 0 1 8.5 9h7a2 2 0 0 1 1.9 1.4L19 15"/><rect x="3" y="14.5" width="18" height="4.5" rx="1.6"/><circle cx="7.2" cy="19.2" r="1.4"/><circle cx="16.8" cy="19.2" r="1.4"/>',
    'tag': '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.6"/>',
    'pin': '<path d="M12 21.5s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z"/><circle cx="12" cy="9.5" r="2.6"/>',
    'star': '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>',
}


def perks_html(family=True):
    items = [('car', 'FREE', 'Travel', 'Up to 30 min'),
             ('tag', '$25 OFF', 'Family Area', 'Calvert County locals') if family else ('tag', '$0', 'Deposit', 'Pay when we finish'),
             ('pin', 'WE COME', 'To You', 'Home, work or dock'),
             ('star', '5.0\u2605', 'Quality &amp; Service', 'Rated on Google')]
    li = ''.join(f'<li class="perk" style="--i:{n}"><span class="perk-ico" aria-hidden="true"><svg viewBox="0 0 24 24">{ICON[ic]}</svg></span>'
                 + (f'<b data-live-rating>{big}</b><span class="perk-t">{t}</span><small><a href="{GOOGLE_REVIEWS}" target="_blank" rel="noopener">{sub} \u2197</a></small></li>' if ic == 'star' else f'<b>{big}</b><span class="perk-t">{t}</span><small>{sub}</small></li>')
                 for n, (ic, big, t, sub) in enumerate(items))
    return f'<ul class="perks reveal" aria-label="Why book VVM">{li}</ul>'


def trail(items):
    # Visible breadcrumb trail that matches the BreadcrumbList data. Last item is the current page (not a link).
    li = ''.join(f'<li><a href="{esc(u.replace(BASE, "") or "/")}">{esc(n)}</a></li>' for n, u in items[:-1])
    li += f'<li aria-current="page">{esc(items[-1][0])}</li>'
    return f'<nav class="crumbs" aria-label="Breadcrumb"><ol>{li}</ol></nav>'


def title_lines(h1):
    # Line 1 = the service (gold foil). Line 2 = the place, coloured and bobbing like DC / MD / VA on the homepage.
    if ' in ' not in h1:
        return f'<span class="st-a">{esc(h1)}</span>'
    a, b = h1.rsplit(' in ', 1)
    one = ' st-one' if len(a) <= 24 else ''
    place, st = (b[:-4], 'MD') if b.endswith(', MD') else (b, '')
    line2 = f'<span class="pl-in">in</span> <span class="pl pl-town">{esc(place)}{"," if st else ""}</span>' + (f' <span class="pl pl-st">{st}</span>' if st else '')
    return f'<span class="st-a{one}">{esc(a)}</span> <span class="st-b">{line2}</span>'


# Typical times from the booking system (server/catalog-static.js), in minutes. Only services bookable online.
TIMES = {
    'full-factory-reset-calvert-county-md': [('Coupe', 300), ('Sedan', 330), ('SUV', 360), ('Truck', 360), ('Mini-Van', 390)],
    'interior-car-detailing-calvert-county-md': [('Sedan', 215), ('SUV or Truck', 240)],
    'ceramic-coating-calvert-county-md': [('Coupe', 300), ('Sedan', 450), ('SUV', 390), ('Truck', 540)],
    'headlight-restoration-calvert-county-md': [('All vehicles', 45)],
    'mobile-car-wash-calvert-county-md': [('Coupe', 75), ('Sedan', 90), ('Truck', 120)],
}


def hm(m):
    h, r = divmod(m, 60)
    return (f'{h} hr' if h else '') + (f' {r} min' if r else '')


def times_html(slug):
    rows = TIMES.get(slug)
    if not rows:
        return ''
    li = ''.join(f'<li><b>{esc(k)}:</b> about {hm(v)}</li>' for k, v in rows)
    return f'<p>Typical time for each vehicle size:</p><ul>{li}</ul><p>Dirty or bigger vehicles take longer. We confirm the time when you book.</p>'

# Owner-approved (2026-12-03). Not-included lines use only the add-on list; prep is the same for every service.
NOT_INCLUDED = {
    'full-factory-reset-calvert-county-md': ['Stain shampoo, water-stain removal, pet hair and odor removal are add-ons.', 'Headlight Restoration and leather or fabric seat coatings are add-ons.'],
    'interior-car-detailing-calvert-county-md': ['Stain shampoo, pet hair removal, odor removal and deep leather clean are add-ons.', 'Exterior washing and paint work are not part of an Interior Reset.'],
    'mobile-car-wash-calvert-county-md': ['The interior is not included. Add an Interior Reset if you want it.', 'Water-stain removal and paint enhancement are add-ons.'],
    'ceramic-coating-calvert-county-md': ['The interior is not included.', 'Leather or fabric seat coatings are add-ons.'],
    'headlight-restoration-calvert-county-md': ['Only the headlights are included. Washing and interior work are separate.'],
}
PREP = ['Remove personal belongings before we arrive. We are not responsible for items left in the vehicle.', 'Leave the keys or tell us how we can get in.', 'Park where we can reach the car, with room to work.', 'Tell us about pet hair, stains or odor when you book so we bring the right add-on.']
PREP_HTML = '<ul>' + ''.join(f'<li>{i}</li>' for i in PREP) + '</ul>'

def hero(eyebrow, h1, lede, crumb_items=(), photos=(), family=True):
    # Homepage look: tilted photo collage with slow zoom, dark glow, holographic title, then a starry stage.
    return f'''<main class="seo-main">
  <section class="hero seo-hero">
    {collage(photos) if photos else ''}
    <div class="hero-inner">
      {trail(crumb_items).replace('class="crumbs"', 'class="crumbs crumbs-dark reveal"') if crumb_items else ''}
      <p class="eyebrow reveal">{esc(tc(eyebrow))}</p>
      <h1 class="seo-title reveal">{title_lines(h1)}</h1>
      <p class="seo-lede reveal">{esc(lede)}</p>
      <div class="hero-btns seo-ctas reveal"><a href="/#book" class="hero-book">Book my day</a><a href="sms:{PHONE_TEL}" class="seo-alt" data-contact>Text Us \u00b7 240-601-9451</a></div>
    </div>
  </section>
  <div class="seo-stage">
  <div class="mem-bg" aria-hidden="true"><i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i></div>
  {perks_html(family)}
  {work_strip(photos) if len(photos) >= 10 else ''}
  <div class="legal-card">
'''


def section(title, body):
    return f'<section class="legal-sec"><h2>{esc(tc(title))}</h2>{body}</section>\n'


def faq_html(items):
    rows = ''.join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in items)
    return section('Questions, answered', f'<div class="faq">{rows}</div>')


def faq_ld(items):
    return {'@context': 'https://schema.org', '@type': 'FAQPage',
            'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in items]}


def crumbs(items):
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList',
            'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate(items)]}


def business():
    return {'@type': 'AutoWash', '@id': BASE + '/#business', 'name': 'VVM Mobile Detailing - Calvert County', 'alternateName': 'VVM Details', 'url': BASE + '/',
            'telephone': '+1-240-601-9451', 'image': BASE + '/assets/og-image.png'}


def service_ld(name, desc, areas):
    return {'@context': 'https://schema.org', '@type': 'Service', 'name': name, 'description': desc, 'provider': business(),
            'areaServed': [{'@type': 'Place', 'name': a} for a in areas]}


def service_list():
    return '<ul>' + ''.join(f'<li><a href="/{s["slug"]}"><b>{esc(s["short"])}</b></a></li>' for s in SERVICES) + '</ul>'


def cta_block(text):
    return f'''  </div>
  <section class="seo-cta"><h2>{esc(tc(text))}</h2><div class="seo-ctas"><a href="/#book" class="hero-book">Book my day</a><a href="sms:{PHONE_TEL}" class="seo-alt" data-contact>Text Us \u00b7 240-601-9451</a></div>
  <p class="muted">No deposit. We take payment only after we complete your service.</p></section>
  </div>
</main>
'''


STEPS = '''<ol class="seo-steps">
<li><b>Pick your services</b> and your vehicle on the booking page.</li>
<li><b>Enter your ZIP code.</b> Travel is free up to 30 minutes, and the family area discount applies automatically.</li>
<li><b>Choose a day and time</b> that works for you.</li>
<li><b>We come to you.</b> Please empty your vehicle of personal belongings and park where we can open the doors and work around it.</li>
</ol>'''

COMMON_FAQ = [
    ('Do I need to pay a deposit?', 'No. There is no deposit. We take payment only after we complete your service.'),
    ('What should I do before you arrive?', 'Please remove all personal belongings and any items from your vehicle so we can complete the detail. Park where we have room to open the doors and work around the vehicle, and let us know if you have water and power access.'),
    ('Can I drop my vehicle off instead?', 'Yes. You can drop off at our home base in Chesapeake Beach, MD. The address is shown when you choose drop-off while booking, and there is no travel fee for drop-off.'),
]

pages = []   # (slug, html, priority)


def write(slug, content, priority='0.8'):
    with open(os.path.join(OUT, slug + '.html'), 'w', encoding='utf-8') as f:
        f.write(content)
    pages.append((slug, priority))


# ---------- hub ----------
hub_faq = [
    ('Do you service all of Calvert County?', 'Yes. We are based in Chesapeake Beach and come to homes, workplaces, docks and marinas across Calvert County. Our family area covers Chesapeake Beach, North Beach, Huntingtown, Owings, Dunkirk and Prince Frederick.'),
    ('How much is travel?', 'Travel is free up to 30 minutes from us. Farther trips have a small travel fee that you see before you book. Customers in our family area never pay a travel fee.'),
    ('What is the family area discount?', 'Customers in the Calvert County family area get FREE travel plus $25 off their total price. It applies automatically when you enter your ZIP code at checkout.'),
    ('Do you also serve DC, Maryland and Virginia?', 'Yes. Calvert County is our home, and we also travel to the DC, MD and VA area. A travel fee applies for longer trips, and you see it before you book.'),
] + COMMON_FAQ
body = hero('Local to Calvert County', 'Mobile Car Detailing in Calvert County, MD',
            'VVM Mobile Detailing is based in Chesapeake Beach and comes to you across Calvert County: Mobile Auto Detailing, Car Wash, Ceramic Coating and more.',
            [('Home', BASE + '/'), ('Calvert County', tag(HUB['slug']))], photos_for(HUB['slug'], 0))
body += section('We come to you', '<p>Mobile detailing means you do not drive anywhere or wait around. We bring everything to your driveway, workplace, dock or marina anywhere in Calvert County. Customers in our Calvert County family area get <b>FREE travel plus $25 off</b>, applied automatically when you enter your ZIP code.</p>')
body += section('Towns we serve', '<p>Tap your town to see how we work there:</p><nav class="seo-links" aria-label="Towns">' + TOWN_LINKS + '</nav><p>Do not see your town? We serve all of Calvert County and the DC, MD and VA area. Enter your ZIP code on the booking page to see your travel fee.</p>')
body += section('Our services in Calvert County', service_list())
body += section('How it works', STEPS)
body += faq_html(hub_faq)
body += cta_block('Ready to book in Calvert County?')
page = head('Calvert County Service Areas | Mobile Auto Detailing | VVM',
            'Mobile Auto Detailing Across Calvert County, MD. Based in Chesapeake Beach. FREE Travel + $25 OFF in Our Family Area. Tap Your Town to Book.',
            HUB['slug'], [service_ld('Mobile car detailing', 'Mobile car wash and detailing in Calvert County, MD.', ['Calvert County, MD'] + [t['name'] + ', MD' for t in TOWNS]),
                          faq_ld(hub_faq), crumbs([('Home', BASE + '/'), ('Calvert County', tag(HUB['slug']))])]) + top() + body + foot()
write(HUB['slug'], page, '0.9')

# ---------- towns ----------
for t in TOWNS:
    fam = t.get('family', True)
    others = ''.join(f'<a href="/{o["slug"]}">{o["name"]}</a>' for o in TOWNS if o['slug'] != t['slug'])
    faq = [
        (f'Do you come to {t["name"]}?', f'Yes. We are a mobile service, so we come to your home or workplace in {t["name"]} (ZIP {t["zip"]}).'),
        (f'How much is travel to {t["name"]}?', f'{t["near"]} Enter ZIP {t["zip"]} while booking and ' + ('your FREE travel and $25 family area discount apply automatically.' if fam else 'your FREE travel applies automatically.')),
    ] + COMMON_FAQ
    county = t.get('county', 'Calvert County')
    body = hero(f'{t["name"]}, {county}', f'Mobile Car Detailing in {t["name"]}, MD',
                f'VVM Mobile Detailing comes to you in {t["name"]}: Mobile Auto Detailing, Car Wash, Ceramic Coating and more. ' + ('FREE Travel + $25 OFF.' if fam else 'FREE Travel (up to 30 min).'),
                [('Home', BASE + '/'), ('Calvert County', tag(HUB['slug'])), (t['name'], tag(t['slug']))], photos_for(t['slug'], 1 + TOWNS.index(t)), fam)
    body += section(f'Detailing that comes to you in {t["name"]}', f'<p>{esc(t["about"])}</p><p>{esc(t["near"])} Enter ZIP <b>{t["zip"]}</b> when you book and you get ' + ('<b>FREE Travel + $25 OFF</b> your total price.</p>' if fam else '<b>FREE Travel</b> applied automatically.</p>'))
    body += section(t['angle'][0], f'<p>{esc(t["angle"][1])}</p>')
    if t.get('quote'):
        body += section(f'What a customer in {t["name"]} said', f'<figure class="seo-quote"><blockquote><p>\u201c{esc(t["quote"][0])}\u201d</p></blockquote><figcaption>\u2605\u2605\u2605\u2605\u2605 {esc(t["quote"][1])}, Google review</figcaption></figure>')
    body += section(f'What we do in {t["name"]}', service_list())
    body += section('How it works', STEPS)
    body += section('Also serving nearby', f'<nav class="seo-links" aria-label="Nearby towns">{others}<a href="/{HUB["slug"]}">All of Calvert County</a></nav>')
    body += faq_html(faq)
    body += cta_block(f'Book mobile detailing in {t["name"]}')
    page = head(f'Mobile Auto Detailing in {t["name"]}, MD | VVM Details',
                f'Mobile Auto Detailing in {t["name"]}, MD. We Come to You! ' + ('FREE Travel + $25 OFF in Calvert County.' if fam else 'FREE Travel up to 30 Min.') + ' 5.0\u2605 on Google. Book Online or Text (240) 601-9451.',
                t['slug'], [service_ld(f'Mobile car detailing in {t["name"]}, MD', f'Mobile car wash and detailing in {t["name"]}, {county}, MD.', [f'{t["name"]}, MD', f'{county}, MD']),
                            faq_ld(faq), crumbs([('Home', BASE + '/'), ('Calvert County', tag(HUB['slug'])), (t['name'], tag(t['slug']))])]) + top() + body + foot()
    write(t['slug'], page)

# ---------- services ----------
for s in SERVICES:
    faq = s['faq'] + [COMMON_FAQ[0], ('Where do you work?', 'We come to you anywhere in Calvert County, including Chesapeake Beach, North Beach, Prince Frederick, Huntingtown, Dunkirk and Owings, and we also travel around the DC, MD and VA area.')]
    body = hero('Calvert County, MD', s['h1'], s['lede'], [('Home', BASE + '/'), ('Calvert County', tag(HUB['slug'])), (s['short'], tag(s['slug']))], photos_for(s['slug'], 8 + SERVICES.index(s)))
    body += section("What's included", '<ul>' + ''.join(f'<li>{i}</li>' for i in s['includes']) + '</ul>')
    body += section('Who it is for', f'<p>{esc(s["who"])}</p>')
    if NOT_INCLUDED.get(s['slug']):
        body += section('What is not included', '<ul>' + ''.join(f'<li>{i}</li>' for i in NOT_INCLUDED[s['slug']]) + '</ul>')
    body += section('Before we arrive', PREP_HTML)
    if TIMES.get(s['slug']):
        body += section('How Long It Takes', times_html(s['slug']))
    body += section('Prices and booking', ('<p>Paint Enhancement + 5 Year Ceramic Coating starts at <b>$715</b> for a coupe. The final price depends on your vehicle size and condition, and we confirm it before we start.</p>' if s['slug'] == 'ceramic-coating-calvert-county-md' else '<p>Prices depend on your vehicle size and are shown live on the booking page before you pick a day. There is no deposit, and we take payment only after we complete your service.</p>') if s['slug'] != 'boat-detailing-calvert-county-md' else f'<p>Every boat is different, so every boat is quoted. Text us at <a href="sms:{PHONE_TEL}">{PHONE_DISPLAY}</a> or email <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>')
    body += section('How it works', STEPS)
    body += section('Serving these towns', f'<nav class="seo-links" aria-label="Towns">{TOWN_LINKS}<a href="/{HUB["slug"]}">All of Calvert County</a></nav>')
    body += section('More services', service_list())
    body += faq_html(faq)
    body += cta_block(f'Book {s["short"].lower() if s["short"] != "The Full Factory Reset" else "the Full Factory Reset"} in Calvert County')
    page = head(f'{s["title"]} | VVM Details', s['desc'], s['slug'],
                [service_ld(s['short'], s['desc'], ['Calvert County, MD']), faq_ld(faq),
                 crumbs([('Home', BASE + '/'), ('Calvert County', tag(HUB['slug'])), (s['short'], tag(s['slug']))])]) + top() + body + foot()
    write(s['slug'], page)

# ---------- membership ----------
# Its own short, immersive page in the Book Now look (dark sky, holographic title). Keep it short.
mem = f"""<main class="mem">
  <div class="mem-bg" aria-hidden="true"><i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i></div>
  <section class="mem-hero">
    <nav class="crumbs crumbs-dark" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Maintenance Membership</li></ol></nav>
    <p class="mem-eyebrow">Clients only</p>
    <h1 class="mem-title">Membership</h1>
  </section>
  <div class="vc vc-page">
    <div class="vc-top"><span>VVM Details</span><span>Member Coupon</span></div>
    <div class="vc-mid">
      <div class="vc-logo"><img src="/assets/vvm-fox.webp" alt="VVM Details fox logo" width="360" height="300"><span>Details</span></div>
      <div class="vc-deal"><p class="vc-label">Membership</p><p class="vc-amt">$100+<sup>OFF</sup></p><svg class="vc-swoosh" viewBox="0 0 300 30" aria-hidden="true"><path d="M4 26C90 8 190 2 296 6" fill="none" stroke="#2d78f0" stroke-width="6" stroke-linecap="round"/></svg></div>
    </div>
    <div class="vc-facts"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>Next Full Factory Reset</span><i aria-hidden="true"></i><span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>Valid 2 Months</span></div>
    <div class="vc-btns"><a href="/#book" class="vc-b">Book Now</a><button type="button" class="vc-b dark" data-activate>Activate</button></div>
  </div>
  <ol class="mem-steps">
    <li><span>1</span><h2>Book your Full Factory Reset</h2><p>Ceramic sealant included.</p></li>
    <li><span>2</span><h2>Open your Garage</h2><p>Your coupon is waiting.</p></li>
    <li><span>3</span><h2>Save $100+</h2><p>Use it within 2 months.</p></li>
  </ol>
  <div class="mem-ctas"><a href="/#book" class="mem-btn">Book my day</a><a href="/client-login" class="mem-btn ghost">Enter my Garage</a></div>
  <p class="mem-note">No sign-up. No fees.</p>
</main>
"""
page = head('Maintenance Membership | VVM Details',
            'Get a Full Factory Reset and your next one is $100+ off. Starts by itself in your Garage. Use it within 2 months.',
            'membership', [crumbs([('Home', BASE + '/'), ('Maintenance Membership', tag('membership'))])]).replace('<body class="seo-page seo-x">', '<body class="mem-page">') + top() + mem + foot()
write('membership', page, '0.7')

# ---------- gift cards ----------
# Paid by card on Square's checkout page (server/gift-cards.js). Same dark-sky look as the membership page.
gift = r"""<main class="mem gift">
  <div class="mem-bg" aria-hidden="true"><i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i></div>
  <section class="mem-hero">
    <nav class="crumbs crumbs-dark" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Gift Cards</li></ol></nav>
    <p class="mem-eyebrow">Give the shine</p>
    <h1 class="mem-title">Gift Cards</h1>
  </section>
  <div id="giftDone" class="gift-done" hidden aria-live="polite"></div>
  <form id="giftForm" class="gift-form" novalidate>
    <div class="vgc vgc-page" aria-hidden="true">
      <i class="vgc-band b1"></i><i class="vgc-band b2"></i>
      <div class="vgc-photo" style="--img:url(https://res.cloudinary.com/kwsr06pq/image/upload/f_auto,q_auto,w_900/vvm/black-lexus-is-front)"></div>
      <p class="vgc-kick">Mobile Detailing<br>&amp; Ceramic Coating</p>
      <div class="vgc-brand"><img src="/assets/vvm-fox.webp" alt="" width="360" height="300"><span>Details</span></div>
      <p class="vgc-title"><span>Gift</span> <span>Card</span></p>
      <p class="vgc-amt"><b data-gpick-show>$100</b> <small data-gpick-sub>Any service</small></p>
    </div>
    <div class="gift-pick" data-gpick>
<div class="gp-mode" role="group" aria-label="Gift type"><button type="button" data-mode="amount" aria-pressed="true">Any amount</button><button type="button" data-mode="reset" aria-pressed="false">Full Factory Reset</button></div>
<div class="gp-amount">
  <div class="gp-stepper"><button type="button" class="gp-step" data-step="-25" aria-label="25 dollars less">−</button><label class="gp-field"><span>$</span><input class="gp-num" type="number" inputmode="numeric" min="25" max="1000" step="5" value="100" aria-label="Gift amount in dollars"></label><button type="button" class="gp-step" data-step="25" aria-label="25 dollars more">+</button></div>
  <div class="gp-quicks"><button type="button" class="gp-quick" data-v="50">$50</button><button type="button" class="gp-quick" data-v="100">$100</button><button type="button" class="gp-quick" data-v="150">$150</button><button type="button" class="gp-quick" data-v="250">$250</button></div>
</div>
<div class="gp-sizes" hidden></div>
<input type="hidden" name="amount" value="10000"><input type="hidden" name="reset" value="">
    </div>
    <div class="gift-fields">
      <label>Your name<input name="buyerName" autocomplete="name" required></label>
      <label>Your email<input name="buyerEmail" type="email" autocomplete="email" required></label>
      <label>Their name <small>optional</small><input name="toName" autocomplete="off"></label>
      <label>Their email <small>blank = sent to you</small><input name="toEmail" type="email" autocomplete="off"></label>
      <label class="gift-wide">Message <small>optional</small><textarea name="message" rows="2" maxlength="300"></textarea></label>
      <input class="gift-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    </div>
    <p class="gift-err" id="giftErr" role="alert"></p>
    <div class="mem-ctas"><button class="mem-btn" id="giftPay" type="submit">Pay with card</button></div>
    <p class="mem-note">Secure checkout by Square. The code arrives by email. One-time use on any booking.</p>
  </form>
</main>
<script src="/gift-picker.js" defer></script>
<script>
(function(){
  var f=document.getElementById('giftForm'),err=document.getElementById('giftErr'),done=document.getElementById('giftDone'),pay=document.getElementById('giftPay');
  var money=function(c){return '$'+(c/100)};
  f.addEventListener('submit',function(e){
    e.preventDefault();err.textContent='';var d=new FormData(f),b={};d.forEach(function(v,k){b[k]=v});b.amount=+b.amount||0;
    if(!b.reset&&!(b.amount>=2500&&b.amount<=100000)){err.textContent='Pick an amount from $25 to $1,000, or a Full Factory Reset size.';return}
    if(!b.buyerName||b.buyerName.trim().length<2){err.textContent='Please enter your name.';return}
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.buyerEmail||'')){err.textContent='Please enter your email.';return}
    pay.disabled=true;pay.textContent='Opening checkout...';
    fetch('/api/gift-card',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Please try again.');return j})})
      .then(function(j){location.href=j.url}).catch(function(x){err.textContent=x.message;pay.disabled=false;pay.textContent='Pay with card'});
  });
  var gift=new URLSearchParams(location.search).get('gift');if(!gift)return;
  f.hidden=true;done.hidden=false;done.innerHTML='<p class="gift-wait">Checking your payment...</p>';
  var tries=0;(function look(){
    fetch('/api/gift-card?gift='+encodeURIComponent(gift)).then(function(r){return r.json()}).then(function(j){
      if(j.paid){var who=j.to_email?(j.to_name||j.to_email):'you';done.innerHTML='<p class="gift-yay">YAY!</p><div class="mem-ticket"><div class="mem-ticket-top"><span>VVM Details</span><span>Gift card</span></div><p class="mem-ticket-deal">'+money(j.amount_cents)+'</p>'+(j.label?'<p class="gift-label">'+j.label+'</p>':'')+'<div class="mem-ticket-foot"><span>Code <b class="gift-code"></b></span><span>One-time <b>use</b></span></div></div><p class="mem-sub">We emailed it to <b class="gift-who"></b>.</p>';done.querySelector('.gift-code').textContent=j.code;done.querySelector('.gift-who').textContent=who;return}
      if(++tries<6){setTimeout(look,2500);return}
      done.innerHTML='<p class="mem-sub">We have not seen your payment yet. If you paid, your code will be emailed shortly. Questions? Text <a href="sms:+12406019451">(240) 601-9451</a>.</p>';
    }).catch(function(){done.innerHTML='<p class="mem-sub">Could not check right now. If you paid, your code will be emailed. Text <a href="sms:+12406019451">(240) 601-9451</a> with questions.</p>'});
  })();
})();
</script>
"""
page = head('Gift Cards | VVM Details',
            'Gift a Mobile Auto Detail! VVM Gift Cards for Any Amount or a Full Factory Reset, Paid Securely and Sent by Email. Good Across Calvert County.',
            'gift-cards', [crumbs([('Home', BASE + '/'), ('Gift Cards', tag('gift-cards'))])]).replace('<body class="seo-page seo-x">', '<body class="mem-page">') + top() + gift + foot()
write('gift-cards', page, '0.6')

# ---------- sitemap and slugs ----------
urls = [(BASE + '/', '1.0'), (BASE + '/privacy.html', '0.3'), (BASE + '/terms.html', '0.3')] + [(tag(slug), pr) for slug, pr in pages]
with open(os.path.join(OUT, 'sitemap.xml'), 'w', encoding='utf-8') as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
    for u, pr in urls:
        f.write(f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><priority>{pr}</priority></url>\n')
    f.write('</urlset>\n')
with open(os.path.join(os.path.dirname(__file__), 'seo-slugs.json'), 'w') as f:
    json.dump([slug for slug, _ in pages], f, indent=1)
print(f'built {len(pages)} pages')
