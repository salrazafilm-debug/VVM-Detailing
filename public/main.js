const CONTACT_EMAIL = "vvm.detailing@gmail.com";
const $ = s => document.querySelector(s);
const nav = $('#nav'), prog = $('#progress'), cta = $('.float-cta');
const burger = $('#burger'), links = $('#links');

burger.addEventListener('click', () => {
  const o = links.classList.toggle('open');
  burger.setAttribute('aria-expanded', o);
});
links.addEventListener('click', e => { if (e.target.tagName === 'A') { links.classList.remove('open'); burger.setAttribute('aria-expanded', false); } });

// Scroll work runs once per frame (not on every scroll event) and reads page height only when it changes,
// so scrolling never forces the browser to recalculate layout.
let docMax = 1, ticking = false, lastY = 0;
const measure = () => { docMax = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
function onScroll() {
  ticking = false;
  const y = scrollY;
  prog.style.transform = `scaleX(${Math.min(1, y / docMax)})`;
  nav.classList.toggle('scrolled', y > 40);
  cta.classList.toggle('show', y > innerHeight * .7);
  const bkBox = document.getElementById('book');
  if (bkBox) { const r = bkBox.getBoundingClientRect(); cta.classList.toggle('in-book', r.top < innerHeight * .8 && r.bottom > 80); }
  // Menu bar fades away while scrolling down and returns on any scroll up, at the top, or while the phone menu is open
  const dy = y - lastY;
  if (Math.abs(dy) > 6) {
    const keep = y < 80 || links.classList.contains('open') || nav.contains(document.activeElement);
    nav.classList.toggle('nav-hide', !keep && dy > 0);
    lastY = y;
  }
}
const requestTick = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', requestTick, { passive: true });
addEventListener('resize', () => { measure(); requestTick(); });
new ResizeObserver(() => { measure(); requestTick(); }).observe(document.body);
measure(); onScroll();

// Reveal as soon as an element's top edge enters the screen (tall cards used to wait until 15% was visible, which
// showed blank pink space). Short stagger, capped, so nothing feels slow.
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: 0, rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('.reveal').forEach(el => {
  el.style.transitionDelay = el.closest('.cards,.pillars,.gallery,.how-grid') ? Math.min([...el.parentElement.children].indexOf(el), 3) * 55 + 'ms' : '';
  io.observe(el);
});

// Pause the endless shine/glow animations on anything that is off screen, so only what you can see is animating.
const pauser = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-off', !e.isIntersecting)), { rootMargin: '120px 0px' });
document.querySelectorAll('.hero,.marquee,#services .card,#services .flip,.statement,.how,#work,.book,.footer').forEach(el => pauser.observe(el));


$('#yr').textContent = new Date().getFullYear();

/* ---------- Booking calendar ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = c => '$' + (c / 100).toLocaleString('en-US', { maximumFractionDigits: 0 });
const dur = m => { const h = Math.floor(m / 60), r = m % 60; return h ? `${h} hr${h > 1 ? 's' : ''}${r ? ` ${r} min` : ''}` : `${r} min`; };
const fmtTime = t => { let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
const keyOf = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const dateOf = k => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8));
const longDate = k => dateOf(k).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

async function realApi(path, opts) {
  const r = await fetch('/api' + path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), { status: r.status });
  return j;
}
const api = (...a) => (window.VVM_API || realApi)(...a);

const now0 = new Date();
// count: 1 vehicle, 2 vehicles (same day, back to back), 3 = "3 or more" (we send them to text / email us)
// cars[i] = services picked for vehicle i: { item, kind, v }
const S = { linkCoupon: /[?&]coupon=/.test(location.search), addonList: [], addons: [[], []], coupon: null, discount: null, referral: null, optIn: false, form: { first: '', last: '', phone: '', email: '', address: '', notes: '', optin: false }, where: { mode: 'come', zip: '', info: null, busy: false }, step: 'service', services: null, open: null, count: 1, active: 0, cars: [[]], multi: false, vehicles: ['', ''], locked: [false, false], vError: '', focusV: false, notice: '', y: now0.getFullYear(), m: now0.getMonth(), days: {}, loading: false, date: null, time: null, error: '', busy: false, result: null };
const bk = $('#bk');
if (window.VVM_DEMO) $('#demoBadge').hidden = false;

const contactLine = `<p class="muted">Call or text <a href="tel:+12406019451"><b>(240) 601-9451</b></a> or email ${esc(CONTACT_EMAIL)}.</p>`;
const CERAMIC_MSG = 'Ceramic coating takes the whole day, so it is booked on its own. Text or email us if you want to combine it.';
const INCLUDED_MSG = 'The Full Factory Reset already includes the Interior and Exterior Reset.';

/* ----- cart helpers ----- */
const carItems = i => S.cars[i] || [];
const booked = () => S.cars.slice(0, S.count === 2 ? 2 : 1);               // the vehicles being booked
const carMin = i => carItems(i).reduce((n, x) => n + x.v.minutes, 0);
// Interior add-ons: only for a Full Factory Reset or Interior Reset.
// Same rules as server/addons.js (the server checks them again when the booking is made).
const addonsOk = i => carItems(i).some(x => x.kind === 'full' || x.kind === 'interior');
const addonSize = i => {
  for (const x of carItems(i)) {
    if (x.kind !== 'full' && x.kind !== 'interior') continue;
    const l = String(x.v.label || '').toLowerCase();
    if (/mini.?van/.test(l)) return 'minivan'; if (/coupe/.test(l)) return 'coupe'; if (/sedan/.test(l)) return 'sedan';
    if (/suv/.test(l)) return 'suv'; if (/truck/.test(l)) return 'truck';
  }
  return null;
};
const addonPrice = (a, i) => {
  if (!addonsOk(i)) return null;
  if (a.group === 'engine' && !carItems(i).some(x => x.kind === 'full')) return null;   // engine bay deal: Full Factory Reset only
  if (a.onlySizes && !a.onlySizes.includes(addonSize(i))) return null;
  if (a.id === '3rd-row' && S.car && S.car[i] && ['coupe', 'sedan', 'truck'].includes(S.car[i].body)) return null;   // no 3rd row on these
  return a.sizePrices ? (a.sizePrices[addonSize(i)] ?? null) : a.priceCents;
};
const carAddons = i => S.addonList.filter(a => (S.addons[i] || []).includes(a.id) && addonPrice(a, i) != null).map(a => ({ ...a, priceCents: addonPrice(a, i) }));
const carCents = i => carItems(i).reduce((n, x) => n + x.v.priceCents, 0) + carAddons(i).reduce((n, a) => n + a.priceCents, 0);
const totalMin = () => booked().reduce((n, _, i) => n + carMin(i), 0);
const totalCents = () => booked().reduce((n, _, i) => n + carCents(i), 0);
// ---- Where we go, travel fee and the ONE discount per booking (the biggest wins) ----
const FAMILY_OFF = 2500, REFERRAL_OFF = 2000;
const DROP = { street: '3412 Hillside Pl', city: 'Chesapeake Beach', state: 'MD', zip: '20732' };
const cleanZip = z => String(z || '').replace(/\D/g, '').slice(0, 5);
const hasReset = () => booked().some((_, i) => carItems(i).some(x => x.item === 'Full Factory Reset'));
// where we come from: "come" needs a checked ZIP code; "drop" (drop-off) needs nothing
const whereOk = () => S.where.mode === 'drop' || !!(S.where.info && S.where.info.ok && S.where.info.zip === cleanZip(S.where.zip));
const feeCents = () => (S.where.mode === 'come' && S.where.info && S.where.info.ok ? S.where.info.feeCents : 0);
// a code, the family area and a referral never stack: only the biggest is used. A membership price takes none.
function activeDiscount() {
  if (S.coupon) return null;
  const c = [];
  if (S.discount) c.push({ kind: 'code', label: `Code ${S.discount.code}`, cents: S.discount.amountCents });
  if (S.where.info && S.where.info.ok && S.where.info.family) c.push({ kind: 'family', label: 'Family area', cents: FAMILY_OFF });
  if (S.referral && hasReset()) c.push({ kind: 'referral', label: 'Referral, new client', cents: REFERRAL_OFF });
  return c.length ? c.reduce((x, y) => (y.cents > x.cents ? y : x)) : null;
}
const discountCents = () => Math.min(totalCents() - twoCarCents(), (activeDiscount() || { cents: 0 }).cents);
// What the customer pays: services minus the two-vehicle saving and the one discount, plus the travel fee (never discounted).
const payCents = () => totalCents() - twoCarCents() - discountCents() + feeCents();
const planStr = () => booked().map(c => c.map(x => x.v.id).join('.')).join(',');
const names = i => carItems(i).map(x => x.item).join(' + ');
const vname = i => { const n = (S.vehicles[i] || '').trim(), b = !S.coupon && S.car && S.car[i] && S.car[i].body; return b ? `${n} (${BODY_NAME[b]})` : n; };
// the size only when it is not the body type itself (an SUV on the Truck price says so)
const sizeNote = (i, x) => { const b = !S.coupon && S.car && S.car[i] && S.car[i].body; if (!b) return ` (${x.v.label})`; return new RegExp(BODY_PREF[b][0], 'i').test(x.v.label) || /^regular$/i.test(x.v.label) ? '' : ` (${x.v.label} price)`; };
const lines = () => booked().map((_, i) => `${S.count === 2 ? `Vehicle ${i + 1} (${vname(i)})` : vname(0)}: ${carItems(i).map(x => `${x.item}${sizeNote(i, x)}`).join(' + ')}${carAddons(i).length ? ' + ' + carAddons(i).map(a => a.name).join(' + ') : ''}`);
const title = () => S.count === 2 ? '2 vehicles, same day' : names(0);
// why `g` cannot be added to this vehicle's cart, or '' if it can
function conflict(items, g) {
  const others = items.filter(x => x.item !== g.name).map(x => x.kind);
  if (g.kind === 'ceramic') return others.length || S.count === 2 ? CERAMIC_MSG : '';
  if (others.includes('ceramic')) return CERAMIC_MSG;
  if (g.kind === 'full' && (others.includes('interior') || others.includes('exterior'))) return INCLUDED_MSG;
  if ((g.kind === 'interior' || g.kind === 'exterior') && others.includes('full')) return INCLUDED_MSG;
  return '';
}
const problem = () => (S.count === 2 && booked().some((_, i) => carItems(i).some(x => x.kind === 'ceramic'))) ? CERAMIC_MSG : '';
const ready = () => S.count < 3 && booked().every((_, i) => S.locked[i] && carItems(i).length) && !problem() && checksDone() && whereOk();

function stepper() {
  if (S.coupon) {
    const labels = ['Service', 'Date & time', 'Details'], at = { welcome: 0, service: 0, date: 1, details: 2, confirm: 2, done: 3 }[S.step];
    return `<ol class="bsteps b2-steps">${labels.map((n, i) => `<li class="${i === at ? 'on' : i < at ? 'past' : ''}"><span>${i < at ? '✓' : i + 1}</span><em>${n}</em></li>`).join('')}</ol>`;
  }
  const labels = ['Vehicle', 'Services', 'Location', 'Day & time', 'Details'], subs = ['car', 'svc', 'where'];
  const at = S.step === 'service' ? ({ car: 0, svc: 1, check: 1, where: 2 }[S.sub] ?? 0) : ({ date: 3, details: 4, confirm: 4, done: 5 }[S.step] ?? 0);
  return `<ol class="b2-steps" aria-label="Booking steps">${labels.map((n, i) => {
    const inner = `<span>${i < at ? '✓' : i + 1}</span><em>${n}</em>`;
    const tap = i < at && (i < 3 || S.step === 'details');
    return `<li class="${i === at ? 'on' : i < at ? 'past' : ''}" ${i === at ? 'aria-current="step"' : ''}>${tap ? `<button type="button" data-act="sub" data-to="${i < 3 ? subs[i] : 'date'}">${inner}</button>` : inner}</li>`;
  }).join('')}</ol>`;
}
const back = to => `<button type="button" class="link" data-act="back" data-to="${to}">← Back</button>`;

// Celebration when the ZIP code is in the family area
function familyPopup() {
  document.querySelector('.vvm-pop')?.remove();
  const tones = ['#ffe27a', '#4f8ff0', '#e4572e', '#ffffff', '#8fd0ff', '#f7c948'];
  const confetti = Array.from({ length: 22 }, (_, i) => `<i style="--x:${Math.round(Math.random() * 100)}%;--d:${(Math.random() * 0.8).toFixed(2)}s;--t:${(2.2 + Math.random() * 1.6).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${tones[i % tones.length]}"></i>`).join('');
  const el = document.createElement('div');
  el.className = 'vvm-pop family'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Family area');
  el.innerHTML = `<div class="fam-confetti" aria-hidden="true">${confetti}</div>
    <div class="vvm-pop-card"><span class="fam-pin" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 22.2s7.2-6.3 7.2-12.4a7.2 7.2 0 1 0-14.4 0c0 6.1 7.2 12.4 7.2 12.4Z" fill="#ffe27a"/><circle cx="12" cy="9.8" r="2.7" fill="#1a1214"/></svg></span>
    <p class="vvm-pop-k">FAMILY AREA</p><h3>Congrats!</h3>
    <p class="fam-sub">YOU'RE IN OUR FAMILY AREA!</p>
    <ul class="fam-list"><li class="fl-red">FREE TRAVEL</li><li class="fl-plus" aria-hidden="true">+</li><li class="fl-blue">$25 OFF</li></ul>
    <p class="fam-note">YOUR TOTAL PRICE</p>
    <button type="button" class="vvm-pop-btn">Claim</button></div>`;
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('.vvm-pop-btn')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(el);
  el.querySelector('.vvm-pop-btn').focus({ preventScroll: true });
}
async function checkZip() {
  const zip = cleanZip(S.where.zip);
  S.where.zip = zip; S.where.busy = true; render();
  try { S.where.info = await api('/travel?zip=' + zip); }
  catch { S.where.info = { ok: false, message: 'We could not check that ZIP code. Please try again.' }; }
  S.where.busy = false; render();
  // a family-area ZIP gets a celebration, once per ZIP (not with a membership price: no discount applies there)
  const i = S.where.info;
  if (i && i.ok && i.family && !S.coupon && S.where.celebrated !== i.zip) { S.where.celebrated = i.zip; familyPopup(); }
}
// A form value: what the customer already typed, or the details on file for a coupon customer
function fv(k) {
  if (S.form[k]) return S.form[k];
  const c = S.coupon;
  if (!c) return '';
  if (k === 'first') return String(c.customer || '').split(' ')[0];
  if (k === 'last') return String(c.customer || '').split(' ').slice(1).join(' ');
  if (k === 'phone') return c.phone || '';
  if (k === 'email') return c.email || '';
  if (k === 'address') return c.address || '';
  return '';
}
// What to have ready: shown on the booking-complete screen (the emails say the same)
function readyCard() {
  const items = S.where.mode === 'drop'
    ? ['<b>Empty your vehicle.</b> Please remove all personal belongings. Anything that has to stay must be mentioned in your notes before booking, to avoid any loss or damage. We are not responsible for items left in the vehicle.', '<b>Bring it at your booked time</b> to the drop-off address we showed you.']
    : ['<b>Empty your vehicle.</b> Please remove all personal belongings. Anything that has to stay must be mentioned in your notes before booking, to avoid any loss or damage. We are not responsible for items left in the vehicle.', '<b>Leave room to work.</b> Park where we can open the doors and work all the way around it.', '<b>Water and power.</b> Let us know if you have access. We will confirm anything else when we reach out.'];
  return `<div class="ready"><p class="ready-k">WHAT TO HAVE READY</p><ul>${items.map(t => `<li>${t}</li>`).join('')}</ul></div>`;
}
function whereMsg() {
  const w = S.where, i = w.info;
  if (!i) return '';
  if (!i.ok) return w.mode === 'drop' ? '' : `<p class="err" role="alert">${esc(i.message)}</p><div class="notice-btns"><a class="mini" href="sms:+12406019451">Text (240) 601-9451</a><a class="mini alt" href="mailto:${esc(CONTACT_EMAIL)}?subject=Booking%20outside%20the%20online%20area">Email us</a></div>`;
  const bits = [`${esc(i.city)}, ${esc(i.state)}`];
  if (w.mode === 'come') bits.push(i.feeCents ? `travel fee ${money(i.feeCents)}` : 'no travel fee');
  if (i.family) bits.push('family area: $25 off');
  return `<p class="where-ok">✓ ${bits.join(' · ')}</p>`;
}
// "Where should we come?": a ZIP code sets the travel fee and the family area. Drop-off shows the address and has no fee.
function whereBlock() {
  const w = S.where, drop = w.mode === 'drop';
  return `<div class="where"><p class="where-k">Where should we come?</p>
    <div class="where-opts" role="group" aria-label="Mobile or drop-off">
      <button type="button" class="where-opt ${drop ? '' : 'on'}" aria-pressed="${!drop}" data-act="where" data-v="come"><b>We come to you</b><span>Mobile service</span></button>
      <button type="button" class="where-opt ${drop ? 'on' : ''}" aria-pressed="${drop}" data-act="where" data-v="drop"><b>I'll drop off</b><span>No travel fee</span></button>
    </div>
    ${drop ? '' : '<p class="where-note"><b>FREE travel up to 30 min</b></p>'}
    ${drop ? `<p class="drop-addr">Drop off at <b>${esc(DROP.street)}, ${esc(DROP.city)}, ${DROP.state} ${DROP.zip}</b> · <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${DROP.street}, ${DROP.city}, ${DROP.state} ${DROP.zip}`)}" target="_blank" rel="noopener">Open in Maps</a></p>` : ''}
    <form id="zform" class="zrow" novalidate><label for="f-zip">${drop ? 'Your ZIP code (optional, for the family discount)' : 'Your ZIP code'}</label>
      <div class="v-in"><input id="f-zip" name="zip" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="e.g. 20732" value="${esc(w.zip)}"><button class="mini" type="submit" ${w.busy ? 'disabled' : ''}>${w.busy ? 'Checking…' : 'Check'}</button></div></form>
    ${whereMsg()}</div>`;
}

// Every car make (sold in the US now, or sold here in the past). Used for the car picker and the typo fix.
const MAKES = ['Acura','Alfa Romeo','Alpine','Aston Martin','Audi','Bentley','BMW','Bugatti','Buick','BYD','Cadillac','Chevrolet','Chrysler','Daewoo','Dodge','Eagle','Ferrari','Fiat','Fisker','Ford','Genesis','Geo','GMC','Honda','Hummer','Hyundai','Infiniti','Ineos','Isuzu','Jaguar','Jeep','Karma','Kia','Koenigsegg','Lamborghini','Lancia','Land Rover','Lexus','Lincoln','Lordstown','Lotus','Lucid','Lynk & Co','Maserati','Maybach','Mazda','McLaren','Mercedes-Benz','Mercury','Mini','Mitsubishi','MG','Morgan','Nikola','Nissan','NIO','Oldsmobile','Pagani','Plymouth','Polestar','Pontiac','Porsche','Ram','Rimac','Rivian','Rolls-Royce','Saab','Saturn','Scion','Scout','Smart','Subaru','Suzuki','Tesla','Toyota','Triumph','VinFast','Volkswagen','Volvo','Xpeng','Yugo','Zeekr'];
const makeKeys = MAKES.map(name => ({ name, key: name.toLowerCase().replace(/[^a-z0-9]/g, '') }));
function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
// The make a typed word is close to (1 letter off for short makes, 2 for longer ones), or null.
function closeMake(word) {
  const w = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (w.length < 4) return null;
  let best = null, bestD = Infinity;
  for (const m of makeKeys) { const d = editDistance(w, m.key); if (d < bestD) { bestD = d; best = m; } }
  return best && bestD <= (best.key.length >= 7 ? 2 : 1) ? best.name : null;
}
// Brand logos for the make chips (free CC0 icons in assets/makes). Makes without a logo show as a text chip.
const MAKE_ICON = { 'Toyota': 'toyota.webp', 'Alfa Romeo': 'alfa-romeo.webp', 'Land Rover': 'land-rover.webp', 'Honda': 'honda', 'Ford': 'ford', 'Chevrolet': 'chevrolet', 'Nissan': 'nissan', 'BMW': 'bmw', 'Audi': 'audi', 'Volkswagen': 'volkswagen', 'Hyundai': 'hyundai', 'Kia': 'kia', 'Subaru': 'subaru', 'Jeep': 'jeep', 'Tesla': 'tesla', 'Mazda': 'mazda', 'Ram': 'ram', 'Acura': 'acura', 'Volvo': 'volvo', 'Porsche': 'porsche', 'Mitsubishi': 'mitsubishi', 'Cadillac': 'cadillac', 'Chrysler': 'chrysler', 'Infiniti': 'infiniti', 'Mini': 'mini', 'Fiat': 'fiat', 'Maserati': 'maserati', 'Ferrari': 'ferrari', 'Lamborghini': 'lamborghini', 'Bentley': 'bentley', 'Rolls-Royce': 'rollsroyce', 'Suzuki': 'suzuki', 'GMC': 'gmc.webp', 'Lexus': 'lexus.webp', 'Dodge': 'dodge.webp', 'Mercedes-Benz': 'mercedes-benz.webp' };
const POPULAR_MAKES = ['Toyota', 'Honda', 'Ford', 'Chevrolet', 'Nissan', 'Jeep', 'Ram', 'Subaru', 'Hyundai', 'Kia', 'BMW', 'Mercedes-Benz', 'Volkswagen', 'Tesla', 'Lexus', 'Audi', 'GMC', 'Dodge', 'Mazda', 'Acura'];
// The brand logo for a typed vehicle ("2021 Toyota RAV4" -> Toyota tile), or '' when we have no logo for it.
function vehicleLogo(text, cls = '') {
  const words = String(text || '').trim().split(' ').filter(Boolean);
  const start = /^\d{4}$/.test(words[0] || '') ? 1 : 0;
  for (const span of [2, 1]) {
    const key = words.slice(start, start + span).join(' ').toLowerCase().replace(/[^a-z0-9]/g, '');
    const hit = makeKeys.find(m => m.key === key);
    if (hit && MAKE_ICON[hit.name]) {
      const f = MAKE_ICON[hit.name], pic = /\./.test(f);
      return `<span class="mk-ico mk-ico-sm ${cls}"><img class="${pic ? 'mk-pic mk-' + f.split('.')[0] : ''}" src="assets/makes/${f}${pic ? '' : '.svg'}" alt="${esc(hit.name)} logo" width="26" height="26" decoding="async"></span>`;
    }
  }
  return '';
}
/* ===== Booking: car first (brand, year, model, body type), then services priced for that car ===== */
const BODIES = [
  { id: 'coupe', name: 'Coupe', sub: '2 door' },
  { id: 'sedan', name: 'Sedan', sub: '4 door' },
  { id: 'suv', name: 'SUV', sub: 'Crossover' },
  { id: 'truck', name: 'Truck', sub: 'Pickup' },
  { id: 'minivan', name: 'Mini-Van', sub: 'Van' },
];
const BODY_NAME = Object.fromEntries(BODIES.map(b => [b.id, b.name]));
// Simple side views, drawn with one stroke so they stay crisp at any size
const BODY_SVG = {
  coupe: '<path d="M4 25h3.5m9 0h27m9 0H60v-4.5c0-1.6-1-2.8-2.6-3.2L48 15l-8.4-5.6c-1-.7-2.2-1-3.4-1H25c-1.6 0-3 .7-4 1.9L16 15l-8.8 1.6C5.4 17 4 18.5 4 20.4V25Z"/><path d="M18 15h28"/><circle cx="12" cy="25" r="4.5"/><circle cx="48" cy="25" r="4.5"/>',
  sedan: '<path d="M3 25h4m9 0h29m9 0h7v-5c0-1.7-1.2-3.1-2.9-3.4L50 15l-7-6.2c-.9-.8-2-1.2-3.2-1.2H24.5c-1.4 0-2.7.6-3.6 1.6L15 15l-8.6 1.3C4.5 16.6 3 18.2 3 20.1V25Z"/><path d="M16 15h33M32 8v7"/><circle cx="11.5" cy="25" r="4.5"/><circle cx="49.5" cy="25" r="4.5"/>',
  suv: '<path d="M3 25h4m9 0h29m9 0h7v-7.5c0-1.5-1-2.7-2.4-3L53 13l-5-6.1c-.8-1-2-1.5-3.2-1.5H12.5c-1.6 0-3 .9-3.6 2.3L5.6 13.5 3.9 15C3.3 15.6 3 16.4 3 17.2V25Z"/><path d="M7 13h46M30 5.5V13"/><circle cx="11.5" cy="25" r="4.5"/><circle cx="49.5" cy="25" r="4.5"/>',
  truck: '<path d="M2 25h5m9 0h30m9 0h7v-9H35V7.6c0-1-.8-1.8-1.8-1.8H20.4c-1.2 0-2.3.6-3 1.6L12.5 15H6c-2.2 0-4 1.8-4 4v6Z"/><path d="M13 15h22"/><circle cx="11.5" cy="25" r="4.5"/><circle cx="50.5" cy="25" r="4.5"/>',
  minivan: '<path d="M3 25h4m9 0h29m9 0h7V9.6c0-2.2-1.8-4-4-4H22c-1.5 0-2.9.7-3.8 1.9L13 14.5l-7.4 1.4C4.1 16.2 3 17.5 3 19v6Z"/><path d="M15 14.5h46M33 5.6v8.9M47 5.6v8.9"/><circle cx="11.5" cy="25" r="4.5"/><circle cx="49.5" cy="25" r="4.5"/>',
};
// Which price row a body type uses, best match first (an SUV uses the Truck price for the Exterior Reset, a coupe the Sedan
// price for the Interior Reset, a mini-van the SUV price for the ceramic coating)
const BODY_PREF = { coupe: ['coupe', 'sedan', 'regular'], sedan: ['sedan', 'regular'], suv: ['suv', 'truck', 'regular'], truck: ['truck', 'suv', 'regular'], minivan: ['mini.?van', 'suv', 'truck', 'regular'] };
function variationFor(g, body) {
  for (const p of BODY_PREF[body] || []) { const v = g.variations.find(x => new RegExp(p, 'i').test(x.label)); if (v) return v; }
  return g.variations[0];
}
// Popular models per brand, with their body type, so the body type is picked for the customer (they can change it)
const MODELS = {
  'Toyota': 'Camry:sedan,Corolla:sedan,RAV4:suv,Highlander:suv,Grand Highlander:suv,4Runner:suv,Tacoma:truck,Tundra:truck,Sienna:minivan,Prius:sedan,Sequoia:suv,Corolla Cross:suv,GR86:coupe,Supra:coupe',
  'Honda': 'Civic:sedan,Accord:sedan,CR-V:suv,HR-V:suv,Pilot:suv,Passport:suv,Odyssey:minivan,Ridgeline:truck,Prologue:suv',
  'Ford': 'F-150:truck,F-250:truck,F-350:truck,Ranger:truck,Maverick:truck,Explorer:suv,Escape:suv,Bronco:suv,Bronco Sport:suv,Edge:suv,Expedition:suv,Mustang:coupe,Mustang Mach-E:suv,Fusion:sedan',
  'Chevrolet': 'Silverado:truck,Colorado:truck,Equinox:suv,Traverse:suv,Tahoe:suv,Suburban:suv,Trax:suv,Trailblazer:suv,Blazer:suv,Malibu:sedan,Camaro:coupe,Corvette:coupe,Impala:sedan',
  'Nissan': 'Altima:sedan,Sentra:sedan,Maxima:sedan,Versa:sedan,Rogue:suv,Pathfinder:suv,Murano:suv,Kicks:suv,Armada:suv,Frontier:truck,Titan:truck,Leaf:sedan',
  'Jeep': 'Wrangler:suv,Grand Cherokee:suv,Cherokee:suv,Compass:suv,Renegade:suv,Wagoneer:suv,Grand Wagoneer:suv,Gladiator:truck',
  'Ram': '1500:truck,2500:truck,3500:truck',
  'Subaru': 'Outback:suv,Forester:suv,Crosstrek:suv,Ascent:suv,Impreza:sedan,Legacy:sedan,WRX:sedan,BRZ:coupe',
  'Hyundai': 'Elantra:sedan,Sonata:sedan,Tucson:suv,Santa Fe:suv,Palisade:suv,Kona:suv,Venue:suv,Ioniq 5:suv,Santa Cruz:truck',
  'Kia': 'Telluride:suv,Sorento:suv,Sportage:suv,Seltos:suv,Soul:sedan,Forte:sedan,K5:sedan,Optima:sedan,Carnival:minivan,Sedona:minivan,EV6:suv',
  'BMW': '3 Series:sedan,5 Series:sedan,7 Series:sedan,4 Series:coupe,2 Series:coupe,X1:suv,X3:suv,X5:suv,X7:suv,M3:sedan,M4:coupe,i4:sedan,iX:suv',
  'Mercedes-Benz': 'C-Class:sedan,E-Class:sedan,S-Class:sedan,CLA:sedan,GLA:suv,GLB:suv,GLC:suv,GLE:suv,GLS:suv,G-Class:suv,Sprinter:minivan',
  'Volkswagen': 'Jetta:sedan,Passat:sedan,Golf:sedan,GTI:sedan,Tiguan:suv,Atlas:suv,Taos:suv,ID.4:suv',
  'Tesla': 'Model 3:sedan,Model Y:suv,Model S:sedan,Model X:suv,Cybertruck:truck',
  'Lexus': 'RX:suv,NX:suv,GX:suv,LX:suv,UX:suv,TX:suv,ES:sedan,IS:sedan,LS:sedan,RC:coupe',
  'Audi': 'A3:sedan,A4:sedan,A6:sedan,Q3:suv,Q5:suv,Q7:suv,Q8:suv,e-tron:suv',
  'GMC': 'Sierra:truck,Canyon:truck,Yukon:suv,Acadia:suv,Terrain:suv,Hummer EV:truck',
  'Dodge': 'Charger:sedan,Challenger:coupe,Durango:suv,Hornet:suv,Journey:suv,Grand Caravan:minivan',
  'Mazda': 'Mazda3:sedan,Mazda6:sedan,CX-30:suv,CX-5:suv,CX-50:suv,CX-70:suv,CX-90:suv,MX-5 Miata:coupe',
  'Acura': 'MDX:suv,RDX:suv,TLX:sedan,Integra:sedan,ILX:sedan',
  'Chrysler': 'Pacifica:minivan,Voyager:minivan,300:sedan',
  'Cadillac': 'Escalade:suv,XT4:suv,XT5:suv,XT6:suv,CT4:sedan,CT5:sedan,Lyriq:suv',
  'Buick': 'Enclave:suv,Encore:suv,Envision:suv,Envista:suv',
  'Infiniti': 'QX50:suv,QX60:suv,QX80:suv,Q50:sedan',
  'Volvo': 'XC40:suv,XC60:suv,XC90:suv,S60:sedan,S90:sedan',
  'Porsche': 'Cayenne:suv,Macan:suv,911:coupe,Panamera:sedan,Taycan:sedan',
  'Land Rover': 'Range Rover:suv,Range Rover Sport:suv,Defender:suv,Discovery:suv',
  'Genesis': 'GV70:suv,GV80:suv,G70:sedan,G80:sedan',
  'Lincoln': 'Navigator:suv,Aviator:suv,Nautilus:suv,Corsair:suv',
  'Mitsubishi': 'Outlander:suv,Eclipse Cross:suv,Mirage:sedan',
  'Rivian': 'R1T:truck,R1S:suv',
};
// Sport and popular trims, shown after the model (optional). Pricing does not change with the trim.
const TRIMS = {
  'Mercedes-Benz': { 'C-Class': 'C 300,AMG C 43,AMG C 63', 'E-Class': 'E 350,E 450,AMG E 43,AMG E 53,AMG E 63', 'S-Class': 'S 500,S 580,AMG S 63,Maybach S 580', 'CLA': 'CLA 250,AMG CLA 35,AMG CLA 45', 'GLA': 'GLA 250,AMG GLA 35,AMG GLA 45', 'GLC': 'GLC 300,AMG GLC 43,AMG GLC 63', 'GLE': 'GLE 350,GLE 450,AMG GLE 53,AMG GLE 63', 'GLS': 'GLS 450,GLS 580,AMG GLS 63,Maybach GLS 600', 'G-Class': 'G 550,AMG G 63' },
  'BMW': { '3 Series': '330i,330e,M340i', '4 Series': '430i,M440i', '5 Series': '530i,540i,M550i', '7 Series': '740i,760i', 'M3': 'M3,M3 Competition,M3 CS', 'M4': 'M4,M4 Competition,M4 CSL', 'X3': 'xDrive30i,M40i,X3 M', 'X5': 'xDrive40i,M50i,M60i,X5 M', 'X7': 'xDrive40i,M60i,Alpina XB7' },
  'Audi': { 'A3': 'A3,S3,RS 3', 'A4': 'A4,S4', 'A6': 'A6,S6,RS 6', 'Q5': 'Q5,SQ5', 'Q7': 'Q7,SQ7', 'Q8': 'Q8,SQ8,RS Q8' },
  'Lexus': { 'IS': 'IS 300,IS 350 F Sport,IS 500 F Sport', 'RC': 'RC 350 F Sport,RC F', 'ES': 'ES 350,ES 300h', 'RX': 'RX 350,RX 350h,RX 500h F Sport' },
  'Dodge': { 'Charger': 'SXT,GT,R/T,Scat Pack,SRT Hellcat', 'Challenger': 'SXT,GT,R/T,Scat Pack,SRT Hellcat', 'Durango': 'GT,R/T,SRT 392,SRT Hellcat' },
  'Ford': { 'Mustang': 'EcoBoost,GT,Mach 1,Dark Horse,Shelby GT500', 'F-150': 'XL,XLT,Lariat,King Ranch,Platinum,Raptor', 'Bronco': 'Badlands,Wildtrak,Raptor' },
  'Chevrolet': { 'Camaro': 'LT,SS,ZL1', 'Corvette': 'Stingray,Z06,E-Ray,ZR1', 'Silverado': 'LT,RST,LTZ,High Country,ZR2', 'Tahoe': 'LT,RST,Z71,High Country' },
  'Jeep': { 'Grand Cherokee': 'Laredo,Limited,Overland,Summit,SRT,Trackhawk', 'Wrangler': 'Sport,Sahara,Rubicon,Rubicon 392' },
  'Ram': { '1500': 'Big Horn,Laramie,Rebel,Limited,TRX' },
  'Tesla': { 'Model 3': 'Long Range,Performance', 'Model Y': 'Long Range,Performance', 'Model S': 'Long Range,Plaid', 'Model X': 'Long Range,Plaid' },
  'Toyota': { 'Camry': 'LE,SE,XSE,TRD', 'Tacoma': 'SR5,TRD Sport,TRD Off-Road,TRD Pro', 'Tundra': 'SR5,Limited,TRD Pro,Capstone', '4Runner': 'SR5,TRD Off-Road,TRD Pro' },
  'Honda': { 'Civic': 'LX,Sport,Si,Type R', 'Accord': 'LX,Sport,Touring' },
  'Hyundai': { 'Elantra': 'SEL,N Line,Elantra N', 'Ioniq 5': 'SEL,Limited,Ioniq 5 N' },
  'Volkswagen': { 'Golf': 'GTI,Golf R', 'Jetta': 'SE,GLI' },
  'Cadillac': { 'CT4': 'CT4,CT4-V,CT4-V Blackwing', 'CT5': 'CT5,CT5-V,CT5-V Blackwing', 'Escalade': 'Luxury,Sport,Escalade-V' },
  'Porsche': { '911': 'Carrera,Carrera S,GTS,Turbo S,GT3', 'Cayenne': 'Cayenne,S,GTS,Turbo', 'Macan': 'Macan,S,GTS' },
  'Acura': { 'TLX': 'A-Spec,Type S', 'Integra': 'A-Spec,Type S' },
  'Subaru': { 'WRX': 'WRX,Premium,TR' },
};
const trimsOf = (make, model) => String((TRIMS[make] || {})[model] || '').split(',').filter(Boolean);
const modelsOf = make => String(MODELS[make] || '').split(',').filter(Boolean).map(x => { const [name, body] = x.split(':'); return { name, body }; });
const normM = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// The body type for a typed model ("rav4 xle" -> suv), longest match first, or ''
// Also finds the model from a trim typed on its own ("C63" -> C-Class, "M340i" -> 3 Series)
function modelHit(make, model) {
  const m = normM(model);
  if (!m) return null;
  const ms = modelsOf(make);
  const hit = ms.slice().sort((a, b) => b.name.length - a.name.length).find(x => m.startsWith(normM(x.name)));
  if (hit) return hit;
  for (const x of ms) for (const t of trimsOf(make, x.name)) {
    const k = normM(t), short = k.replace(/^(amg|maybach)/, '');
    if (k.length > 2 && (m.startsWith(k) || (short.length > 2 && m.startsWith(short)))) return x;
  }
  return null;
}
const guessBody = (make, model) => (modelHit(make, model) || {}).body || '';
const blankCar = () => ({ make: '', year: '', model: '', trim: '', body: '', auto: false });
S.car = [blankCar(), blankCar()];
S.sub = 'car';
const carDone = i => { const c = S.car[i]; return !!(c && c.make && /^\d{4}$/.test(c.year) && c.model.trim() && c.body); };
function carMissing(i) {
  const c = S.car[i];
  if (!c.make) return 'Tap your vehicle brand.';
  if (!c.year) return 'Tap the year.';
  if (!c.model.trim()) return 'Type or tap your model.';
  if (!c.body) return 'Choose the body type.';
  return '';
}
function syncCar(i) {
  const c = S.car[i];
  const mdl = c.model.trim(), tr = c.trim && normM(c.trim).startsWith(normM(mdl)) ? '' : c.trim;
  const name = tr ? `${mdl} ${tr}` : (c.trim && normM(c.trim).startsWith(normM(mdl)) ? c.trim : mdl);
  S.vehicles[i] = [c.year, c.make, name].filter(Boolean).join(' ');
  S.locked[i] = carDone(i);
  // the services already picked follow the body type (same service, the price for this body type)
  if (c.body && S.services) S.cars[i] = carItems(i).map(x => { const g = S.services.find(s => s.name === x.item); return g ? { ...x, v: variationFor(g, c.body) } : x; });
}
const TWO_CAR_OFF = 5000;
const twoCarCents = () => (S.count === 2 && !S.coupon ? Math.min(TWO_CAR_OFF, totalCents()) : 0);

const logoFor = (name, alt = '') => {
  const f = MAKE_ICON[name];
  if (!f) return `<span class="mk-ico b2-mono" aria-hidden="true">${esc(String(name || '?').slice(0, 1))}</span>`;
  const pic = /\./.test(f);
  return `<span class="mk-ico"><img class="${pic ? 'mk-pic mk-' + f.split('.')[0] : ''}" src="assets/makes/${f}${pic ? '' : '.svg'}" alt="${esc(alt)}" width="30" height="30" decoding="async"></span>`;
};
const brandTile = name => `<button type="button" class="b2-brand ${S.car[S.active].make === name ? 'on' : ''}" data-act="brand" data-v="${esc(name)}">${logoFor(name)}<span>${esc(name)}</span></button>`;
function otherMakeChips(q) {
  const p = normM(q);
  if (!p) return '';
  let list = makeKeys.filter(m => m.key.startsWith(p)).map(m => m.name);
  if (!list.length) { const c = closeMake(p); if (c) list = [c]; }
  return list.length ? list.slice(0, 6).map(n => `<button type="button" class="b2-chip" data-act="brand" data-v="${esc(n)}">${esc(n)}</button>`).join('')
    : '<p class="b2-hint">No match yet. Keep typing, or text us if it is not listed.</p>';
}
function bodyTiles(i) {
  const c = S.car[i];
  return `<div class="b2-bodies" role="group" aria-label="Body type">${BODIES.map(b => `<button type="button" class="b2-body ${c.body === b.id ? 'on' : ''}" aria-pressed="${c.body === b.id}" data-act="body" data-v="${b.id}"><svg viewBox="0 0 64 32" aria-hidden="true">${BODY_SVG[b.id]}</svg><b>${b.name}</b><small>${b.sub}</small></button>`).join('')}</div>
    ${c.body && c.auto ? `<p class="b2-hint ok">✓ Picked from your model. Tap another if it is wrong.</p>` : ''}`;
}

function carPane() {
  const i = S.active, c = S.car[i];
  let h = (S.linkCoupon ? couponForm() : '');
  if (S.count === 2) h += carTabs();
  h += `<h3 class="b2-h">${S.count === 2 ? `Vehicle ${i + 1}: what do you drive?` : 'What do you drive?'}</h3>`;
  if (S.count === 2 && i === 1) h += '<p class="b2-save">✓ Second vehicle: <b>$50 off</b> your total</p>';
  if (!c.make || S.brandOpen) {
    h += `<p class="b2-k">Choose your brand</p><div class="b2-brands">${POPULAR_MAKES.map(brandTile).join('')}</div>
      <div class="b2-other"><label for="b2Make">Other brand</label><input id="b2Make" class="b2-in" placeholder="Type your brand" autocomplete="off" autocapitalize="words" enterkeyhint="search" value="${esc(S.makeQ || '')}"><div class="b2-sug" id="b2Sug">${otherMakeChips(S.makeQ)}</div></div>`;
    return h;
  }
  const y0 = now0.getFullYear() + 1;
  const years = Array.from({ length: y0 - 1979 }, (_, k) => y0 - k);
  h += `<button type="button" class="b2-picked" data-act="brandopen" aria-label="Change brand, ${esc(c.make)}">${logoFor(c.make)}<b>${esc(c.make)}</b><span>Change</span></button>
    <p class="b2-k">Year</p><div class="b2-years" id="b2Years" role="group" aria-label="Year">${years.map(y => `<button type="button" class="b2-yr ${String(y) === c.year ? 'on' : ''}" aria-pressed="${String(y) === c.year}" data-act="year" data-v="${y}">${y}</button>`).join('')}</div>`;
  if (!c.year) return h;
  const ms = modelsOf(c.make), mHit = modelHit(c.make, c.model);
  h += `<label class="b2-k" for="b2Model">Model</label>
    <input id="b2Model" class="b2-in" value="${esc(c.model)}" placeholder="${ms.length ? `e.g. ${esc(ms.slice(0, 2).map(m => m.name).join(', '))}` : 'Type your model'}" autocomplete="off" autocapitalize="words" enterkeyhint="done">
    ${ms.length ? `<div class="b2-models">${ms.slice(0, 8).map(m => `<button type="button" class="b2-chip ${mHit && mHit.name === m.name ? 'on' : ''}" data-act="model" data-v="${esc(m.name)}">${esc(m.name)}</button>`).join('')}</div>` : ''}
    <div id="b2Trims">${trimBlock(i)}</div>
    <p class="b2-k">Body type</p><div id="b2Body">${bodyTiles(i)}</div>`;
  return h;
}

// Trim chips for the chosen model (optional): AMG, M, RS, SRT and more
function trimBlock(i) {
  const c = S.car[i], hit = modelHit(c.make, c.model), ts = hit ? trimsOf(c.make, hit.name) : [];
  if (!ts.length || normM(c.model) !== normM(hit.name)) return '';
  return `<p class="b2-k">Trim <span class="b2-opt">optional</span></p><div class="b2-trims">${ts.map(t => `<button type="button" class="b2-chip b2-trim ${c.trim === t ? 'on' : ''} ${/^(AMG|M\d|RS|SRT|Type R|Hellcat|Shelby|Raptor|TRX|Trackhawk|Z06|ZL1|ZR|GT3|Turbo|Plaid|Blackwing|Scat|Dark Horse|Maybach|S\d|SQ|CS|Competition|Performance|F Sport|RC F|Escalade-V|CT\d-V|.*\bN$|Golf R|GLI|Si$)/.test(t) ? 'hot' : ''}" data-act="trim" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
}

// The vehicle(s) at the top of the services: tap the one shown to edit it, tap the other to switch
function carTabs() {
  const n = S.count === 2 ? 2 : 1;
  return `<div class="b2-cars ${n === 2 ? 'two' : ''}">${Array.from({ length: n }, (_, i) => {
    const c = S.car[i], done = carDone(i), on = i === S.active;
    return `<button type="button" class="b2-car ${on ? 'on' : ''}" data-act="pickcar" data-i="${i}">${c.make ? logoFor(c.make) : `<span class="mk-ico b2-mono">${i + 1}</span>`}<span class="b2-car-t"><b>${done ? esc(S.vehicles[i]) : `Vehicle ${i + 1}`}</b><small>${done ? `${esc(BODY_NAME[c.body])}${on && S.sub !== 'car' ? ' · Edit' : ''}` : 'Add details'}</small></span></button>`;
  }).join('')}${n === 2 ? '<button type="button" class="b2-rmcar" data-act="rmcar" aria-label="Remove vehicle 2">✕</button>' : ''}</div>`;
}

// One line about each service, from the homepage cards, and its photo
const CLD = 'https://res.cloudinary.com/kwsr06pq/image/upload/f_auto,q_auto,w_160,h_160,c_fill/vvm/';
const SVC_INFO = {
  full: { d: 'Interior + exterior bundle with a FREE 3-month ceramic sealant', tag: '#1 Most booked', img: 'black-lexus-is-on-grass' },
  interior: { d: 'Deep clean of every surface, nano ceramic on interior plastics', img: 'red-black-mercedes-amg-interior' },
  exterior: { d: 'Hand wash, iron & clay decontamination, ceramic sealant', img: 'black-ford-f250-side' },
  headlight: { d: 'Foggy, yellow headlights sanded, polished and sealed', img: 'uploads/headlight-after' },
  ceramic: { d: '5-year ceramic protection. Booked on its own: it takes the whole day', tag: 'Premium', img: 'red-audi-tt-side' },
};
const glossGroup = () => (S.services || []).find(g => g.kind === 'gloss');
const hasBase = i => carItems(i).some(x => x.kind === 'full' || x.kind === 'exterior');
const ICON_ADD = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>', ICON_OK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
// The Gloss Boost upgrade, inside the Full Factory Reset or Exterior Reset card once that is added
function glossUpgrade(i) {
  const g = glossGroup(); if (!g) return '';
  const v = variationFor(g, S.car[i].body), on = carItems(i).some(x => x.kind === 'gloss');
  const quote = `Hi! I'd like a quote for a Two-Step Paint Correction on my ${S.vehicles[i]}${S.car[i].body ? ` (${BODY_NAME[S.car[i].body]})` : ''}.`;
  return `<div class="b2-up ${on ? 'on' : ''}">
    <button type="button" class="b2-up-main" data-act="gloss" aria-pressed="${on}">
      <span class="b2-up-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg></span>
      <span class="b2-up-t"><em>Upgrade</em><b>Gloss Boost</b><small>One-step paint correction · about ${dur(v.minutes)}</small></span>
      <span class="b2-up-p"><b>+${money(v.priceCents)}</b><i class="b2-add" aria-hidden="true">${on ? ICON_OK : ICON_ADD}</i></span>
    </button>
    <div class="b2-quote"><span><b>Two-Step Paint Correction</b><small>For deeper swirls and scratches</small></span><a class="b2-qbtn" href="sms:+12406019451?&body=${encodeURIComponent(quote)}">Needs quote</a></div>
  </div>`;
}
function svcCard(g, gi, i) {
  const v = variationFor(g, S.car[i].body), on = carItems(i).some(x => x.item === g.name), info = SVC_INFO[g.kind] || { d: '' };
  const ad = activeDiscount(), off = ad && i === 0 && g.kind !== 'headlight' ? Math.min(ad.cents, v.priceCents) : 0;
  const base = g.kind === 'full' || g.kind === 'exterior';
  return `<div class="b2-svc k-${esc(g.kind)} ${on ? 'on' : ''}">
    <button type="button" class="b2-svc-main" data-act="svc" data-g="${gi}" aria-pressed="${on}">
      ${info.img ? `<img class="b2-svc-img" src="${CLD}${info.img}" alt="" width="64" height="64" loading="lazy" decoding="async">` : ''}
      <span class="b2-svc-t">${info.tag ? `<em class="b2-tag">${info.tag}</em>` : ''}<b>${esc(g.name)}</b><small>${esc(info.d)}</small><small class="b2-time">About ${dur(v.minutes)}${base && !on && glossGroup() ? ' · <span class="b2-gl">✦ Gloss Boost upgrade</span>' : ''}</small></span>
      <span class="b2-svc-p">${off ? `<s>${money(v.priceCents)}</s>` : ''}<b>${money(v.priceCents - off)}</b>${off ? `<em class="b2-svc-off">${esc(ad.kind === 'code' ? ad.label : ad.label)}</em>` : ''}<i class="b2-add" aria-hidden="true">${on ? ICON_OK : ICON_ADD}</i><span class="sr">${on ? 'Added' : 'Add'}</span></span>
    </button>
    ${base && on ? glossUpgrade(i) : ''}
  </div>`;
}
function svcPane() {
  const i = S.active, items = carItems(i);
  let h = carTabs() + `<h3 class="b2-h">Pick your services</h3><p class="b2-sub">Prices for your <b>${esc(BODY_NAME[S.car[i].body] || 'vehicle')}</b>. Tap to add, tap again to remove.</p>`;
  h += `<div class="b2-svcs">${S.services.map((g, gi) => g.kind === 'gloss' ? '' : svcCard(g, gi, i)).join('')}</div>`;
  const k = items.map(x => x.kind);
  if (k.includes('interior') && k.includes('exterior')) h += '<p class="b2-tip"><b>Tip:</b> the Full Factory Reset includes both and costs less.</p>';
  if (S.count === 1) {
    h += `<div class="b2-more"><button type="button" class="b2-addcar" data-act="addcar"><i aria-hidden="true">+</i> Add a vehicle <span>save $50</span></button>
      <a class="b2-3" href="sms:+12406019451">3+ vehicles? Text us</a></div>`;
  }
  return h;
}
// ---- Quick check (after services, when there is interior work): pet hair, stains and odor each need a yes or no,
// the engine bay deal for a Full Factory Reset, then the optional extras ----
S.ans = [{}, {}];
const MUST = [
  { id: 'pet-hair', icon: '🐾', q: 'Pet hair?', hint: 'Extra pet hair removal. If there is little to none, it is okay to skip.' },
  { id: 'stain', icon: '🧽', q: 'Stains on seats or carpets?', hint: 'Shampoo for stains and spills.' },
  { id: 'odor', icon: '🌬️', q: 'Any odors?', hint: 'Odor removal for smoke, pet or musty smells.' },
];
const addonById = id => S.addonList.find(a => a.id === id);
const mustFor = i => MUST.filter(m => { const a = addonById(m.id); return a && addonPrice(a, i) != null; });
const needsCheck = i => mustFor(i).length > 0 || S.addonList.some(a => addonPrice(a, i) != null);
const answered = (i, id) => ((S.ans[i] || {})[id]) || ((S.addons[i] || []).includes(id) ? 'yes' : '');
const checkLeft = () => S.coupon ? 0 : booked().reduce((n, _, i) => n + mustFor(i).filter(m => !answered(i, m.id)).length, 0);
const checksDone = () => checkLeft() === 0;
function checkPane() {
  let h = `<h3 class="b2-h">Quick check before you book</h3><p class="b2-sub">So we bring the right tools and your price stays exact. Tap <b>Yes</b> or <b>No</b>.</p>`;
  booked().forEach((_, i) => {
    if (!needsCheck(i)) return;
    const mine = S.addons[i] || [];
    if (S.count === 2) h += `<p class="b2-chk-car">${logoFor(S.car[i].make)}<b>${esc(vname(i))}</b></p>`;
    h += `<div class="b2-chk">${mustFor(i).map(m => { const v = answered(i, m.id), pr = addonPrice(addonById(m.id), i);
      return `<div class="b2-q ${v ? 'done ' + v : ''}" id="q-${i}-${m.id}"><span class="b2-q-ic" aria-hidden="true">${m.icon}</span><span class="b2-q-t"><b>${m.q}</b><small>${m.hint}</small></span>
        <div class="b2-q-btns" role="group" aria-label="${esc(m.q)}"><button type="button" class="b2-yes ${v === 'yes' ? 'on' : ''}" aria-pressed="${v === 'yes'}" data-act="ans" data-car="${i}" data-id="${m.id}" data-v="yes">Yes · +${money(pr)}</button><button type="button" class="b2-no ${v === 'no' ? 'on' : ''}" aria-pressed="${v === 'no'}" data-act="ans" data-car="${i}" data-id="${m.id}" data-v="no">No</button></div></div>`; }).join('')}</div>`;
    const eng = addonById('engine'), ep = eng && addonPrice(eng, i);
    if (ep != null) {
      const on = mine.includes('engine');
      h += `<div class="b2-deal ${on ? 'on' : ''}"><span class="b2-deal-tag">Deal with your Full Factory Reset</span>
        <div class="b2-deal-row"><span class="b2-deal-t"><b>Add an Engine Bay Detail?</b><small>Degreased, cleaned and dressed under the hood.</small></span>
        <span class="b2-deal-p">${eng.wasCents ? `<s>${money(eng.wasCents)}</s>` : ''}<b>${money(ep)}</b>${eng.wasCents ? `<em>Save ${money(eng.wasCents - ep)}</em>` : ''}</span></div>
        <button type="button" class="b2-deal-btn" aria-pressed="${on}" data-act="addon" data-car="${i}" data-id="engine">${on ? '✓ Added to your booking' : `Yes, add it for ${money(ep)}`}</button></div>`;
    }
    const rest = S.addonList.filter(a => a.id !== 'engine' && !MUST.some(m => m.id === a.id) && addonPrice(a, i) != null);
    if (rest.length) h += `<p class="b2-k">Would you like to add? <span class="b2-opt">optional</span></p><div class="b2-ex-list">${rest.map(a => { const on = mine.includes(a.id); return `<button type="button" class="b2-ex ${on ? 'on' : ''}" aria-pressed="${on}" data-act="addon" data-car="${i}" data-id="${esc(a.id)}"><span><b>${esc(a.name)}</b>${a.note ? `<small>${esc(a.note)}</small>` : ''}</span><em>${on ? '✓' : '+'} ${money(addonPrice(a, i))}</em></button>`; }).join('')}</div>`;
  });
  return h;
}
// The one discount (code / family / referral) is spread over the service lines in order, so each line can show its
// regular price crossed out and what it costs now. Same total as before.
function lineOffs() {
  let left = discountCents(); const out = {};
  booked().forEach((_, i) => {
    carItems(i).forEach(x => { const cut = Math.min(left, x.v.priceCents); out[`s${i}:${x.v.id}`] = cut; left -= cut; });
    carAddons(i).forEach(a => { const cut = Math.min(left, a.priceCents); out[`a${i}:${a.id}`] = cut; left -= cut; });
  });
  return out;
}
const slash = (was, now) => was > now ? `<s>${money(was)}</s> ${money(now)}` : money(now);
function receipt() {
  const two = twoCarCents(), d = activeDiscount(), full = totalCents() + feeCents(), pay = payCents();
  const L = (a, b, cls = '') => `<p class="b2-r-l ${cls}"><span>${a}</span><span>${b}</span></p>`, offs = lineOffs();
  return `<div class="b2-rcpt"><p class="b2-k">Your booking</p>
    ${booked().map((_, i) => `<div class="b2-r-car"><p class="b2-r-v">${logoFor(S.car[i].make)}<span><b>${esc(S.vehicles[i])}</b><small>${esc(BODY_NAME[S.car[i].body] || '')}</small></span><button type="button" class="link" data-act="pickcar" data-i="${i}">Edit</button></p>
      ${carItems(i).map(x => { const c = offs[`s${i}:${x.v.id}`] || 0; return L(esc(x.item), slash(x.v.priceCents, x.v.priceCents - c)); }).join('')}${carAddons(i).map(a => { const c = offs[`a${i}:${a.id}`] || 0, was = Math.max(a.wasCents || 0, a.priceCents); return L(`+ ${esc(a.name)}${a.wasCents && a.wasCents > a.priceCents ? ` <small>deal: save ${money(a.wasCents - a.priceCents)}</small>` : ''}`, was > a.priceCents - c ? `<s>${money(was)}</s> ${money(a.priceCents - c)}` : money(a.priceCents), 'sub'); }).join('')}</div>`).join('')}
    ${two ? L('Two-vehicle saving', `−${money(two)}`, 'save') : ''}
    ${d && discountCents() ? L(`✓ ${esc(d.label)} applied <small>one discount per booking, already taken off above</small>`, '', 'save') : ''}
    ${feeCents() ? L(`Travel fee · ${esc(S.where.info.city)}`, money(feeCents())) : ''}
    <p class="b2-r-tot"><span>Total<small>About ${dur(totalMin())}</small></span><span>${pay < full ? `<s>${money(full)}</s>` : ''}<b>${money(pay)}</b></span></p>
    ${S.discount || S.referral ? `<p class="b2-r-x">${S.discount ? '<button type="button" class="link" data-act="nodiscount">Remove code</button>' : ''}${S.referral ? '<button type="button" class="link" data-act="noreferral">Remove referral</button>' : ''}</p>` : ''}
    <p class="b2-nodep">No deposit. You pay after the job is done.</p></div>`;
}
// The bar at the bottom: the running total and the next step. On phones it stays on screen while booking.
function bar() {
  let label = 'Continue', ok = false, hint = '';
  if (S.sub === 'car') { ok = carDone(S.active); hint = ok ? vname(S.active) : carMissing(S.active); label = ok ? 'Choose services' : 'Continue'; }
  else if (S.sub === 'svc') {
    ok = carItems(S.active).length > 0 && !problem();
    hint = problem() || (ok ? '' : 'Tap a service to add it.');
    const other = booked().findIndex((_, k) => k !== S.active && (!S.locked[k] || !carItems(k).length));
    label = ok && other >= 0 ? `Next: vehicle ${other + 1}` : 'Continue';
  } else if (S.sub === 'check') {
    const left = checkLeft(); ok = left === 0; hint = ok ? '' : `${left} quick question${left > 1 ? 's' : ''} left`; label = 'Continue';
  } else { ok = ready(); hint = whereOk() ? '' : (S.where.mode === 'drop' ? '' : 'Check your ZIP code or choose drop-off.'); label = 'Pick a day'; }
  const any = booked().some((_, i) => carItems(i).length), full = totalCents() + feeCents(), pay = payCents();
  return `<div class="b2-bar" id="b2Bar"><div class="b2-bar-t">${any
    ? `<small>${S.sub === 'check' && hint ? esc(hint) : S.count === 2 ? '2 vehicles' : 'Total'}</small><span>${pay < full ? `<s>${money(full)}</s>` : ''}<b class="b2-total" data-c="${pay}">${money(pay)}</b></span>`
    : `<small>${S.sub === 'car' && carDone(S.active) ? 'Your vehicle' : S.sub === 'car' ? 'Step 1 of 5' : 'Your total'}</small><span class="b2-bar-h">${esc(hint || 'Let\'s get started')}</span>`}</div>
    <button type="button" class="b2-next ${ok ? '' : 'off'}" data-act="next2" ${ok ? '' : 'aria-disabled="true"'}>${label}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>`;
}
function updateBar() { const b = document.getElementById('b2Bar'); if (b) { b.outerHTML = bar(); countUp(); } }
// the total counts up or down to its new value
function countUp() {
  const el = document.querySelector('#bk .b2-total'); if (!el) { S.shownPay = null; return; }
  const to = +el.dataset.c, from = S.shownPay == null ? to : S.shownPay;
  S.shownPay = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now(), ms = 420;
  el.classList.add('bump');
  const tick = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = money(Math.round((from + (to - from) * e) / 100) * 100); if (k < 1) requestAnimationFrame(tick); else { el.textContent = money(to); el.classList.remove('bump'); } };
  requestAnimationFrame(tick);
}
async function next2() {
  const i = S.active;
  if (S.sub === 'car') {
    if (!carDone(i)) { S.notice = carMissing(i); render(); return; }
    syncCar(i); S.notice = ''; S.brandOpen = false; S.sub = 'svc'; render(); return;
  }
  if (S.sub === 'svc') {
    if (!carItems(i).length) { S.notice = 'Tap a service to add it.'; render(); return; }
    if (problem()) { S.notice = problem(); render(); return; }
    const j = booked().findIndex((_, k) => !S.locked[k] || !carItems(k).length);
    S.notice = ''; S.extrasOpen = false;
    if (j >= 0) { S.active = j; S.sub = S.locked[j] ? 'svc' : 'car'; render(); return; }
    S.sub = booked().some((_, k) => needsCheck(k)) ? 'check' : 'where'; render(); return;
  }
  if (S.sub === 'check') {
    if (!checksDone()) {
      S.notice = 'Please answer each question with Yes or No.'; render();
      const first = booked().map((_, k) => mustFor(k).filter(m => !answered(k, m.id)).map(m => `q-${k}-${m.id}`)).flat()[0];
      document.getElementById(first)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      return;
    }
    S.notice = ''; S.sub = 'where'; render(); return;
  }
  if (!whereOk()) { S.notice = 'Check your ZIP code first (or choose drop-off).'; S.focusZ = true; render(); return; }
  if (!ready()) return;
  S.notice = ''; S.date = null; S.time = null; S.error = ''; S.step = 'date'; await loadMonth();
}
function serviceStep() {
  if (S.coupon) return couponStep();
  const pane = S.sub === 'svc' ? svcPane() : S.sub === 'check' ? checkPane() : S.sub === 'where' ? whereBlock() + receipt() : carPane();
  const back2 = S.sub === 'svc' ? '<button type="button" class="link b2-back" data-act="sub" data-to="car">← Vehicle</button>'
    : S.sub === 'check' ? '<button type="button" class="link b2-back" data-act="sub" data-to="svc">← Services</button>'
    : S.sub === 'where' ? `<button type="button" class="link b2-back" data-act="sub" data-to="${booked().some((_, k) => needsCheck(k)) ? 'check' : 'svc'}">← ${booked().some((_, k) => needsCheck(k)) ? 'Quick check' : 'Services'}</button>` : '';
  const why = S.notice;
  return `${back2}<div class="b2-pane">${pane}</div>${why ? `<p class="b2-notice" role="alert">${esc(why)}</p>` : ''}${bar()}`;
}

// A coupon books one fixed service, so the picker is replaced by the vehicle box and a "Choose a day" button.
function couponStep() {
  const c = S.coupon;
  const sizes = c.garage_offer && c.size_options ? `<label class="g-offer-size">Choose your vehicle size<select id="offerSize">${c.size_options.map(v=>`<option value="${esc(v.id)}" ${v.id===c.id?'selected':''}>${esc(v.label)} · ${money(v.priceCents)} (save ${money(v.savingCents)})</option>`).join('')}</select></label>` : '';
  if (c.membership) return `<div class="coupon-bar"><p><b>VVM Maintenance membership</b> · Full Factory Reset, ${esc(c.label)}<br><s class="was-price">${money(c.normalCents)}</s> <b class="now-price">${money(c.priceCents)}</b> <span class="picked-sub">50% off</span>${c.vehicle ? `<br><span class="picked-sub">${esc(c.vehicle)}</span>` : ''}</p><button type="button" class="link" data-act="nocoupon">Remove</button></div><button class="btn primary" type="button" data-act="go">Choose a day</button>`;
  return `<div class="coupon-bar"><p><b>${esc(c.code)}</b> · Full Factory Reset, ${esc(c.label)} · <b>${money(c.priceCents)}</b>${c.vehicle ? `<br><span class="picked-sub">${esc(c.vehicle)}</span>` : ''}</p><button type="button" class="link" data-act="nocoupon">Remove</button></div>${sizes}
    <button class="btn primary" type="button" data-act="go">Choose a day</button>`;
}

// Apply a valid coupon: its service and price go into the cart, then the vehicle box comes first.
function useCoupon(data) {
  const g = (S.services || []).find(x => x.name === data.item);
  const v = g && g.variations.find(x => x.id === data.id);
  if (!v) return false;
  S.coupon = data; S.count = 1; S.active = 0;
  S.cars = [[{ item: g.name, kind: g.kind, v: { ...v, priceCents: data.priceCents } }]];
  S.vehicles[0] = data.vehicle || ''; S.locked = [true, false]; S.step = 'service'; S.error = '';
  return true;
}

// The coupon box at the top of Book Now (for anyone who has a code).
function couponForm() {
  return `<form id="bkCoupon" class="bk-coupon" novalidate><label for="bkCode">Have a coupon code?</label>
    <div class="coupon-row"><input id="bkCode" name="code" autocomplete="off" autocapitalize="characters" placeholder="Enter code"><button class="mini" type="submit">Apply</button></div>
    <p class="coupon-msg" id="bkCouponMsg" aria-live="polite"></p></form>`;
}

// Redraws the booking and keeps the page where the customer is looking. Swapping the content can make the page
// shorter, and the browser would then drop the view to the bottom of the site. A NEW step shows the top of the booking
// (just under the menu); an update inside a step keeps the booking exactly where it was on screen.
let lastStep = null;
function render() {
  const top0 = bk.getBoundingClientRect().top, stepBefore = lastStep, key = S.step === 'service' ? `service/${S.sub}/${S.active}` : S.step;
  renderBooking();
  lastStep = key;
  countUp();
  const yr = bk.querySelector('.b2-yr.on'), row = yr && yr.parentElement; if (row) row.scrollLeft = yr.offsetLeft - row.offsetLeft - 8;
  if (stepBefore !== null && key !== stepBefore && !matchMedia('(prefers-reduced-motion: reduce)').matches) { bk.classList.remove('b2-swap'); void bk.offsetWidth; bk.classList.add('b2-swap'); }
  if (stepBefore === null || !S.services || !S.services.length) return;   // first draw: do not move the page
  if (key !== stepBefore) {
    window.scrollTo({ left: 0, top: Math.max(0, bk.getBoundingClientRect().top + scrollY - 96), behavior: 'instant' });
  } else {
    const delta = bk.getBoundingClientRect().top - top0;
    if (Math.abs(delta) > 1) window.scrollBy({ left: 0, top: delta, behavior: 'instant' });
  }
}
function renderBooking() {
  if (S.step === 'error') { bk.innerHTML = `<p><b>Online booking is unavailable right now.</b></p>${contactLine}`; return; }
  if (!S.services) { bk.innerHTML = '<p class="muted">Loading open times…</p>'; return; }
  let html = stepper();
  if (S.step === 'service') {
    html += serviceStep();
  } else if (S.step === 'welcome') {
    const c = S.coupon;
    html += `<div class="welcome">
      <p class="welcome-k">Welcome back</p>
      <h3 class="welcome-t">Hi ${esc(c.customer)}!</h3>
      <p class="welcome-l">Thank you for redeeming your coupon. You're saving <b>${money(c.savingCents)}</b>.</p>
      <dl class="welcome-card">
        <dt>Phone</dt><dd>${esc(c.phone || 'Not on file')}</dd>
        <dt>Email</dt><dd>${esc(c.email || 'Not on file')}</dd>
        <dt>Vehicle</dt><dd>${esc(c.vehicle || 'Not on file')}</dd>
        <dt>Address</dt><dd>${esc(c.address || 'Not on file')}</dd>
        <dt>Service</dt><dd>Full Factory Reset, ${esc(c.label)} · ${money(c.priceCents)}</dd>
      </dl>
      ${(!c.address && S.where.mode !== 'drop') ? `<label id="welcomeAddr" class="welcome-addr">Address where we should arrive <em class="req">required</em><input name="address" autocomplete="street-address" placeholder="Street address, city, ZIP" value="${esc(S.form.address)}"></label>` : ''}
      ${whereBlock()}
      ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
      <button class="btn primary" type="button" data-act="coupon-day" ${whereOk() ? '' : 'disabled'}>Select your day</button>
      ${whereOk() ? '' : '<p class="muted small">Check your ZIP code (or choose drop-off) first.</p>'}
      <p class="muted small">Not ${esc(c.customer)}? <button type="button" class="link" data-act="nocoupon">Remove code</button></p>
    </div>`;
  } else if (S.step === 'confirm') {
    html += `${back('date')}
      <div class="sum">
        <p class="sum-k">Confirm your booking</p>
        <h3 class="sum-t">${esc(S.coupon.customer)}</h3>
        <p class="sum-v">${lines().map(esc).join('<br>')}<br>${money(payCents())} · about ${dur(totalMin())}</p>
        <p class="sum-d">${esc(longDate(S.date)).replace(/ (\d+)$/, '&nbsp;$1')} <span class="sum-at">at ${fmtTime(S.time)}</span></p>
      </div>
      ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
      <button class="btn primary" type="button" data-act="confirm" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Booking…' : 'Confirm booking'}</button>
      <p class="nodep">No deposit needed - we take payment only after we complete your service, thank you!</p>`;
  } else if (S.step === 'date') {
    const label = new Date(S.y, S.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const first = new Date(S.y, S.m, 1).getDay(), total = new Date(S.y, S.m + 1, 0).getDate();
    const atNow = S.y === now0.getFullYear() && S.m === now0.getMonth();
    let cells = '<span></span>'.repeat(first);
    for (let d = 1; d <= total; d++) {
      const k = keyOf(S.y, S.m, d), open = (S.days[k] || []).length > 0;
      cells += `<button type="button" class="day ${open ? 'open' : ''} ${S.date === k ? 'sel' : ''}" ${open ? `data-act="day" data-d="${k}"` : 'disabled'} aria-label="${open ? 'Available ' : 'Unavailable '}${esc(longDate(k))}">${d}</button>`;
    }
    html += `${S.coupon ? `<p class="coupon-hello">Hello ${esc(S.coupon.customer || 'there')}! Pick your day.</p>` : ''}${back(S.coupon && S.coupon.customer ? 'welcome' : 'service')}
      <p class="picked"><b>${esc(title())}</b> · ${money(payCents())} · about ${dur(totalMin())}${S.count === 2 ? `<br><span class="picked-sub">${lines().map(esc).join('<br>')}</span>` : ''}</p>
      <div class="cal">
        <div class="cal-head"><button type="button" class="nav-m" data-act="prev" ${atNow ? 'disabled' : ''} aria-label="Previous month">‹</button><b>${label}</b><button type="button" class="nav-m" data-act="next" aria-label="Next month">›</button></div>
        <div class="dow">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<span>${d}</span>`).join('')}</div>
        <div class="grid ${S.loading ? 'loading' : ''}">${cells}</div>
      </div>
      <p class="muted small">${S.loading ? 'Checking open days…' : 'Highlighted days are open.'}</p>
      ${S.date ? `<p class="picked"><b>${esc(longDate(S.date))}</b>, start time:</p><div class="slots">${(S.days[S.date] || []).map(t => `<button type="button" class="slot" data-act="time" data-t="${t}">${fmtTime(t)}</button>`).join('')}</div>` : ''}`;
  } else if (S.step === 'details') {
    html += `${back('date')}
      <div class="sum">
        <p class="sum-k">Your booking</p>
        <h3 class="sum-t">${esc(title())}</h3>
        <p class="sum-v">${lines().map(esc).join('<br>')}<br>${money(payCents())} · about ${dur(totalMin())}</p>
        <p class="sum-d">${esc(longDate(S.date)).replace(/ (\d+)$/, '&nbsp;$1')} <span class="sum-at">at ${fmtTime(S.time)}</span></p>
      </div>
      <form id="bkCoupon" novalidate></form>
      <form id="bform" class="form" novalidate>
        <div class="form-row2">
          <label>First name<input id="f-first" name="first" required autocomplete="given-name" value="${esc(fv('first'))}"></label>
          <label>Last name<input id="f-last" name="last" required autocomplete="family-name" value="${esc(fv('last'))}"></label>
        </div>
        <label>Phone<input id="f-phone" name="phone" type="tel" required autocomplete="tel" value="${esc(fv('phone'))}"></label>
        <label>Email<input id="f-email" name="email" type="email" required autocomplete="email" value="${esc(fv('email'))}"></label>
        ${S.where.mode === 'drop' ? '' : `<label>Address where we should arrive <em class="req">required</em><span class="hint">Street address, city and ZIP.</span><input id="f-address" name="address" required autocomplete="street-address" placeholder="Street address, city, ZIP" value="${esc(fv('address'))}"></label>`}
        <label>Extra concerns <span class="hint">Anything we should know? Stains, pet hair, questions. Optional.</span><textarea id="f-notes" name="notes" rows="3" placeholder="Optional">${esc(fv('notes'))}</textarea></label>
        <div class="bk-coupon bk-coupon-end"><label for="bkCode">Have a coupon or referral code?</label>
          <div class="coupon-row"><input id="bkCode" name="code" form="bkCoupon" autocomplete="off" autocapitalize="characters" placeholder="Enter code"><button class="mini" type="submit" form="bkCoupon">Apply</button></div>
          <p class="coupon-msg" id="bkCouponMsg" aria-live="polite"></p></div>
        <label class="optin"><input type="checkbox" name="optin" ${S.form.optin ? 'checked' : ''}> Email me offers and news (optional, one tap to stop)</label>
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ''}
        <button class="btn primary" type="submit" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Booking…' : 'Book my day'}</button>
        <p class="nodep">No deposit needed - we take payment only after we complete your service, thank you!</p>
        <p class="consent">By booking, you agree to our <a href="terms.html" target="_blank" rel="noopener">Terms</a> and <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>
      </form>`;
  } else if (S.step === 'done') {
    const tones = ['#ffe27a', '#4f8ff0', '#e4572e', '#ffffff', '#8fd0ff', '#f7c948'];
    const confetti = Array.from({ length: 36 }, (_, i) => `<i style="--x:${Math.round(Math.random() * 100)}%;--d:${(Math.random() * 0.9).toFixed(2)}s;--t:${(2.4 + Math.random() * 1.6).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${tones[i % tones.length]};--w:${6 + Math.round(Math.random() * 6)}px"></i>`).join('');
    html = `<div class="done yay">
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="yay-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div>
      <h3 class="yay-big">YAY!</h3>
      ${S.coupon ? `<p class="yay-sub">Congrats, your booking is complete!</p>
      <p class="yay-line" style="text-transform:none;letter-spacing:.02em">Hi ${esc(S.coupon.customer || 'there')}! Thank you for redeeming your coupon - you are saving ${money(S.coupon.savingCents)}! See you on ${esc(longDate(S.date))} at ${fmtTime(S.time)}.</p>` : `<p class="yay-sub">You're all booked and ready!</p>
      <p class="yay-line">Your request is in.</p>`}
      <div class="yay-card">
        <p class="yay-t">${esc(title())}</p>
        <p class="yay-l">${lines().map(esc).join('<br>')}</p>
        <p class="yay-d">${esc(longDate(S.date))} <span>at ${fmtTime(S.time)}</span></p>
      </div>
      ${readyCard()}
      <p class="yay-note">We'll text or email you back to confirm your booking!</p>
      ${contactLine}</div>`;
  }
  bk.innerHTML = html;
  if (S.focusZ) { S.focusZ = false; const z = $('#f-zip'); if (z) { z.focus({ preventScroll: true }); z.setSelectionRange(z.value.length, z.value.length); } }
}

async function loadMonth() {
  S.loading = true; S.days = {}; render();
  try {
    const month = `${S.y}-${String(S.m + 1).padStart(2, '0')}`;
    S.days = (await api(`/availability?plan=${encodeURIComponent(planStr())}&month=${month}`)).days || {};
  } catch (e) { S.error = e.message; }
  S.loading = false; render();
}

bk.addEventListener('click', async e => {
  const t = e.target.closest('[data-act]'); if (!t || t.disabled) return;
  const a = t.dataset.act;
  if (a === 'brand') {
    const c = S.car[S.active], v = t.dataset.v;
    if (c.make !== v) { c.make = v; c.model = ''; c.trim = ''; c.body = c.auto ? '' : c.body; c.auto = false; }
    S.brandOpen = false; S.makeQ = ''; S.notice = ''; syncCar(S.active); render();
  }
  else if (a === 'brandopen') { S.brandOpen = true; render(); }
  else if (a === 'year') { S.car[S.active].year = t.dataset.v; S.notice = ''; syncCar(S.active); render(); }
  else if (a === 'model') {
    const c = S.car[S.active]; c.model = t.dataset.v; c.trim = '';
    const g = guessBody(c.make, c.model); if (g) { c.body = g; c.auto = true; }
    S.notice = ''; syncCar(S.active); render();
  }
  else if (a === 'body') { const c = S.car[S.active]; c.body = t.dataset.v; c.auto = false; S.notice = ''; syncCar(S.active); render(); }
  else if (a === 'next2') { await next2(); }
  else if (a === 'sub') {
    const to = t.dataset.to;
    if (to === 'date') { S.step = 'date'; S.error = ''; render(); return; }
    S.step = 'service'; S.sub = to; S.notice = '';
    if (to !== 'car' && !S.locked[S.active]) S.sub = 'car';
    render();
  }
  else if (a === 'pickcar') {
    const i = +t.dataset.i; S.notice = '';
    if (S.sub === 'where') { S.active = i; S.sub = 'svc'; }
    else if (i === S.active) S.sub = S.sub === 'car' && S.locked[i] ? 'svc' : 'car';
    else { S.active = i; S.sub = S.locked[i] ? 'svc' : 'car'; }
    render();
  }
  else if (a === 'addcar') {
    S.count = 2; while (S.cars.length < 2) S.cars.push([]);
    S.car[1] = S.car[1] || blankCar(); S.addons[1] = S.addons[1] || [];
    S.active = 1; S.sub = S.locked[1] ? 'svc' : 'car'; S.notice = ''; S.extrasOpen = false; render();
  }
  else if (a === 'rmcar') {
    S.count = 1; S.cars = [carItems(0)]; S.addons[1] = []; S.ans[1] = {}; S.car[1] = blankCar(); S.vehicles[1] = ''; S.locked[1] = false;
    S.active = 0; S.notice = ''; if (S.sub === 'car' && S.locked[0]) S.sub = 'svc'; render();
  }
  else if (a === 'gloss') {
    const i = S.active, g = glossGroup(), items = carItems(i);
    if (!g || !hasBase(i)) return;
    S.cars[i] = items.some(x => x.kind === 'gloss') ? items.filter(x => x.kind !== 'gloss') : [...items, { item: g.name, kind: g.kind, v: variationFor(g, S.car[i].body) }];
    S.notice = ''; render();
  }
  else if (a === 'trim') { const c = S.car[S.active]; c.trim = c.trim === t.dataset.v ? '' : t.dataset.v; syncCar(S.active); render(); }
  else if (a === 'ans') {
    const i = +t.dataset.car, id = t.dataset.id, cur = S.addons[i] || [];
    S.ans[i] = S.ans[i] || {}; S.ans[i][id] = t.dataset.v;
    S.addons[i] = t.dataset.v === 'yes' ? [...new Set([...cur, id])] : cur.filter(x => x !== id);
    if (checksDone()) S.notice = '';
    render();
  }
  else if (a === 'extras') { S.extrasOpen = !S.extrasOpen; render(); }
  else if (a === 'svc') {
    const i = S.active, g = S.services[+t.dataset.g], items = carItems(i);
    if (items.some(x => x.item === g.name)) {                                                    // tap again to remove
      S.cars[i] = items.filter(x => x.item !== g.name);
      if (!hasBase(i)) S.cars[i] = carItems(i).filter(x => x.kind !== 'gloss');                 // the upgrade goes with it
    }
    else {
      const why = conflict(items, g);
      if (why) { S.notice = why; render(); return; }
      S.cars[i] = [...items, { item: g.name, kind: g.kind, v: variationFor(g, S.car[i].body) }];
    }
    S.notice = ''; render();
  }
  else if (a === 'addon') { const i = t.dataset.car !== undefined ? +t.dataset.car : S.active, id = t.dataset.id; const cur = S.addons[i] || []; S.addons[i] = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]; if (MUST.some(m => m.id === id)) { S.ans[i] = S.ans[i] || {}; S.ans[i][id] = S.addons[i].includes(id) ? 'yes' : 'no'; } render(); }
  else if (a === 'drop') { const i = +t.dataset.car; S.cars[i] = carItems(i).filter(x => x.v.id !== t.dataset.id); S.notice = ''; render(); }
  else if (a === 'nodiscount') { S.discount = null; render(); }
  else if (a === 'noreferral') { S.referral = null; render(); }
  else if (a === 'where') { S.where.mode = t.dataset.v === 'drop' ? 'drop' : 'come'; render(); }
  else if (a === 'nocoupon') { S.coupon = null; S.cars = [[]]; S.count = 1; S.active = 0; S.car = [blankCar(), blankCar()]; S.vehicles = ['', '']; S.locked = [false, false]; S.sub = 'car'; S.error = ''; render(); }
  else if (a === 'go') { if (!ready()) return; S.date = null; S.time = null; S.error = ''; S.step = 'date'; await loadMonth(); }
  else if (a === 'prev' || a === 'next') { S.m += a === 'next' ? 1 : -1; if (S.m > 11) { S.m = 0; S.y++; } if (S.m < 0) { S.m = 11; S.y--; } S.date = null; await loadMonth(); }
  else if (a === 'day') {
    S.date = t.dataset.d; render();
    // show the start times that just appeared
    document.querySelector('#bk .slots')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  }
  else if (a === 'time') { S.time = t.dataset.t; S.error = ''; S.step = S.coupon && S.coupon.customer ? 'confirm' : 'details'; render(); }
  else if (a === 'coupon-day') { S.date = null; S.time = null; S.error = ''; S.step = 'date'; await loadMonth(); }
  else if (a === 'confirm') { await confirmCoupon(); }
  else if (a === 'back') { S.step = t.dataset.to; S.error = ''; render(); }
});
bk.addEventListener('change', e => {
  if (e.target.id !== 'offerSize' || !S.coupon?.size_options) return;
  const option = S.coupon.size_options.find(v => v.id === e.target.value);
  if (!option) return;
  S.coupon = { ...S.coupon, ...option };
  useCoupon(S.coupon);
  render();
});

// typing the model picks the body type (when the customer has not picked one); typing a brand shows matches
bk.addEventListener('input', e => {
  if (e.target.id === 'b2Model') {
    const i = S.active, c = S.car[i]; c.model = e.target.value;
    const g = guessBody(c.make, c.model);
    if (g && g !== c.body && (!c.body || c.auto)) { c.body = g; c.auto = true; const box = $('#b2Body'); if (box) box.innerHTML = bodyTiles(i); }
    const hit = modelHit(c.make, c.model); document.querySelectorAll('#bk .b2-models [data-act="model"]').forEach(b => b.classList.toggle('on', !!hit && b.dataset.v === hit.name));
    if (c.trim && !(hit && trimsOf(c.make, hit.name).includes(c.trim))) c.trim = '';
    const tb = $('#b2Trims'); if (tb) tb.innerHTML = trimBlock(i);
    syncCar(i); updateBar(); return;
  }
  if (e.target.id === 'b2Make') { S.makeQ = e.target.value; const box = $('#b2Sug'); if (box) box.innerHTML = otherMakeChips(S.makeQ); return; }
  if (e.target.closest && e.target.closest('#bform') && e.target.name) S.form[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (e.target.name === 'address' && e.target.closest('#welcomeAddr')) S.form.address = e.target.value;
  if (e.target.name === 'zip') { S.where.zip = e.target.value; if (S.where.info && S.where.info.zip !== cleanZip(e.target.value)) { S.where.info = null; S.focusZ = true; render(); } } });
bk.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'b2Model') { e.preventDefault(); e.target.blur(); if (carDone(S.active)) next2(); }
  if (e.target.id === 'b2Make') { e.preventDefault(); const first = $('#b2Sug [data-act="brand"]'); if (first) first.click(); }
});

// Coupon customers: book with the details on file. Nothing is typed in for them.
async function confirmCoupon() {
  // The address where we should arrive: on file, or typed on the welcome step. Drop-off needs none.
  const addr = String((S.coupon && S.coupon.address) || S.form.address || '').replace(/\s+/g, ' ').trim();
  if (S.where.mode !== 'drop' && addr.length < 5) { S.error = 'Please enter the address where we should arrive.'; S.step = 'welcome'; render(); return; }
  S.busy = true; S.error = ''; render();
  try {
    const c = S.coupon;
    const plan = booked().map((_, i) => carItems(i).map(x => x.v.id));
    S.result = await api('/book', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: c.customer, phone: c.phone, email: c.email, notes: '', location: S.where.mode === 'drop' ? '' : addr, summary: lines().join(' | '), vehicles: booked().map((_, i) => vname(i)), plan, date: S.date, time: S.time, coupon: c.code, zip: cleanZip(S.where.zip), dropOff: S.where.mode === 'drop', referral: S.referral ? S.referral.code : '', hasReset: hasReset(), servicesCents: totalCents(), optIn: S.optIn }) });
    S.step = 'done'; S.busy = false; render();
    bk.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  } catch (err) {
    S.busy = false; S.error = err.message;
    if (err.status === 409) { S.step = 'date'; S.time = null; S.error = ''; await loadMonth(); return; }
    render();
  }
}

bk.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'zform') { S.where.zip = cleanZip(new FormData(e.target).get('zip')); return checkZip(); }
  if (e.target.id === 'bkCoupon') return applyCoupon(String(new FormData(e.target).get('code') || '').trim(), $('#bkCouponMsg'));
  const f = Object.fromEntries(new FormData(e.target));
  S.form = { first: f.first || '', last: f.last || '', phone: f.phone || '', email: f.email || '', address: f.address || '', notes: f.notes || '', optin: f.optin === 'on' };
  const digits = (f.phone || '').replace(/\D/g, '');
  const address = String(f.address || '').replace(/\s+/g, ' ').trim();
  const tailZip = address.match(/\b(\d{5})(?:-\d{4})?$/);
  if ((f.first || '').trim().length < 1 || (f.last || '').trim().length < 1) S.error = 'Please enter your first and last name.';
  else if (digits.length < 10) S.error = 'Please enter a 10-digit phone number.';
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email || '')) S.error = 'Please enter a valid email.';
  else if (S.where.mode !== 'drop' && address.length < 5) S.error = 'Please enter the address where we should arrive.';
  else if (S.where.mode !== 'drop' && tailZip && cleanZip(S.where.zip) && tailZip[1] !== cleanZip(S.where.zip)) S.error = `The ZIP in your address (${tailZip[1]}) is not the ZIP you checked (${cleanZip(S.where.zip)}). Please fix one of them.`;
  else S.error = '';
  if (S.error) { render(); return; }
  S.busy = true; render();
  try {
    const plan = booked().map((_, i) => carItems(i).map(x => x.v.id));
    S.result = await api('/book', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `${f.first.trim()} ${f.last.trim()}`, phone: f.phone, email: f.email, notes: f.notes, location: S.where.mode === 'drop' ? '' : address, website: f.website, summary: lines().join(' | '), vehicles: booked().map((_, i) => vname(i)), plan, addons: booked().map((_, i) => carAddons(i).map(a => a.id)), date: S.date, time: S.time, coupon: S.coupon ? S.coupon.code : '', discount: S.discount && !S.coupon ? S.discount.code : '', zip: cleanZip(S.where.zip), dropOff: S.where.mode === 'drop', referral: S.referral ? S.referral.code : '', hasReset: hasReset(), servicesCents: totalCents(), optIn: f.optin === 'on', offerVariationId: S.coupon?.garage_offer ? S.coupon.id : undefined }) });
    S.step = 'done'; S.busy = false; render();
    bk.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    return;
  } catch (err) {
    S.error = err.message;
    if (err.status === 409) { S.step = 'date'; S.time = null; S.busy = false; await loadMonth(); S.error = ''; return; }
  }
  S.busy = false; render();
});

(async function init() {
  try { const sv = await api('/services'); S.services = sv.services; S.addonList = sv.addons || []; if (!S.services.length) throw new Error('none'); }
  catch { S.step = 'error'; S.services = []; }
  render();
})();

// Phones: "Show info" opens and closes a card's description
document.querySelectorAll('.info-toggle').forEach(btn => btn.addEventListener('click', () => {
  // both cards in the same row open together, so the row stays even
  const card = btn.closest('.card'), open = !card.classList.contains('info-open');
  document.querySelectorAll(`.card[data-row="${card.dataset.row}"]`).forEach(c => {
    c.classList.toggle('info-open', open);
    const b = c.querySelector('.info-toggle');
    if (b) { b.setAttribute('aria-expanded', open); b.textContent = open ? 'Hide info' : 'Show info'; }
  });
}));

document.querySelectorAll('.sizes').forEach(ul => ul.addEventListener('click', e => {
  const b = e.target.closest('.size'); if (!b) return;
  const on = b.classList.toggle('flipped');
  b.setAttribute('aria-pressed', on);
}));

/* ---------- "More info" flip card ---------- */
document.querySelectorAll('.flip').forEach(w => {
  const inner = w.querySelector('.flip-inner'), front = w.querySelector('.flip-face.front'), back = w.querySelector('.flip-face.back');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer;
  const inert = (el, on) => { el.toggleAttribute('inert', on); el.setAttribute('aria-hidden', String(on)); };
  inert(back, true);
  // Phones and tablets: no 3D flip (tall rotated layers are unreliable on iOS). The faces simply swap with a fade.
  const flat = () => matchMedia('(max-width:900px)').matches;
  function set(open) {
    clearTimeout(timer);
    const f = flat();
    if (!f) {
      if (open) { inner.style.height = front.offsetHeight + 'px'; inner.offsetHeight; inner.style.height = back.offsetHeight + 'px'; }
      else { inner.style.height = back.offsetHeight + 'px'; inner.offsetHeight; inner.style.height = front.offsetHeight + 'px'; timer = setTimeout(() => { if (!w.classList.contains('flipped')) inner.style.height = ''; }, reduce ? 0 : 750); }
    } else inner.style.height = '';
    w.classList.toggle('flipped', open);
    inert(front, open); inert(back, !open);
    w.querySelectorAll('[data-flip="open"]').forEach(b => b.setAttribute('aria-expanded', String(open)));
    w.scrollIntoView({ behavior: reduce || f ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => (open ? back.querySelector('h3') : w.querySelector('[data-flip="open"]')).focus({ preventScroll: true }), reduce || f ? 0 : 750);
  }
  w.addEventListener('click', e => { const b = e.target.closest('[data-flip]'); if (b) set(b.dataset.flip === 'open'); });
  w.addEventListener('keydown', e => { if (e.key === 'Escape' && w.classList.contains('flipped')) set(false); });
  // keep the card height in step with the open guide (tab changes, images loading, window resize)
  new ResizeObserver(() => { if (!w.classList.contains('flipped')) return; inner.style.height = flat() ? '' : back.offsetHeight + 'px'; }).observe(back);
});

/* ---------- guide tabs ---------- */
document.querySelectorAll('.pe-tabs').forEach(tabs => {
  const btns = [...tabs.querySelectorAll('[role="tab"]')];
  const panels = btns.map(b => document.getElementById(b.getAttribute('aria-controls')));
  const select = i => { btns.forEach((b, j) => { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; panels[j].hidden = j !== i; }); if (panels[i].id === 'panel-media') loadMedia(panels[i]); };
  btns.forEach((b, i) => b.addEventListener('click', () => select(i)));
  tabs.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = (btns.indexOf(document.activeElement) + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length;
    select(n); btns[n].focus();
  });
});

/* ---------- photo + video slots: drop files in assets/uploads/ and they appear (checked only when the Photos & Video tab is first opened) ---------- */
const IMG_EXT = ['jpg', 'jpeg', 'png', 'webp'], VID_EXT = ['mp4', 'webm', 'mov'];
function loadMedia(root = document) {
  function firstThatLoads(urls, test, done) { (function next(i) { if (i >= urls.length) return done(null); test(urls[i], ok => ok ? done(urls[i]) : next(i + 1)); })(0); }
  const caption = slot => { const c = document.createElement('span'); c.className = 'cap'; c.textContent = slot.dataset.label || ''; return c; };
  root.querySelectorAll('.mslot[data-img]').forEach(slot => {
    if (slot.dataset.probed) return; slot.dataset.probed = '1';
    const base = 'assets/uploads/' + slot.dataset.img;
    firstThatLoads(IMG_EXT.map(x => `${base}.${x}`), (src, cb) => { const im = new Image(); im.onload = () => cb(true); im.onerror = () => cb(false); im.src = src; }, src => {
      if (!src) return;
      const im = document.createElement('img'); im.src = src; im.alt = slot.dataset.alt || slot.dataset.label || ''; im.loading = 'lazy';
      slot.replaceChildren(im, caption(slot)); slot.classList.add('filled');
    });
  });
  root.querySelectorAll('.mslot[data-video]').forEach(slot => {
    if (slot.dataset.probed) return; slot.dataset.probed = '1';
    const base = 'assets/uploads/' + slot.dataset.video;
    firstThatLoads(VID_EXT.map(x => `${base}.${x}`), (src, cb) => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => cb(true); v.onerror = () => cb(false); v.src = src; }, src => {
      if (!src) return;
      const v = document.createElement('video'); v.src = src; v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.setAttribute('aria-label', slot.dataset.label || 'Video');
      v.muted = true; v.loop = true; v.preload = 'auto';
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) new IntersectionObserver(es => { es[0].isIntersecting ? v.play().catch(() => {}) : v.pause(); }, { threshold: .4 }).observe(v);
      slot.replaceChildren(v); slot.classList.add('filled');
    });
  });
}


/* ---------- Reviews: the owner's own (reviews.json) plus Google's (/api/reviews, once the owner connects it) ---------- */
(async function reviews() {
  const grid = $('#revGrid'); if (!grid) return;
  let own = { reviews: [], googleReviewUrl: '' }, g = null;
  try { own = await (await fetch('reviews.json', { cache: 'no-cache' })).json(); } catch {}
  try { g = (await (await fetch('/api/reviews')).json()).google; } catch {}
  const stars = n => '★'.repeat(Math.max(1, Math.min(5, Math.round(n)))) + '☆'.repeat(5 - Math.max(1, Math.min(5, Math.round(n))));
  let photoN = 0;
  // Long reviews show their first part and a "Read more" that opens the rest (native details, no script needed)
  const SHORT = 170;
  const reviewText = t => {
    const s = String(t || '');
    if (s.length <= SHORT) return `<div class="rev-text">${esc(s)}</div>`;
    let cut = s.lastIndexOf(' ', SHORT);
    if (cut < 100) cut = SHORT;
    return `<div class="rev-text">${esc(s.slice(0, cut))}… <details class="rev-more"><summary>Read more</summary>${esc(s.slice(cut).trim())}</details></div>`;
  };
  const card = (r, src) => `<article class="rev">${r.photo ? `<img class="rev-photo" src="${esc(r.photo)}" alt="${esc(r.name)}\u2019s car" loading="${photoN++ < 3 ? 'eager' : 'lazy'}" decoding="async">` : ''}<div class="rev-body"><p class="rev-stars" aria-label="${r.rating || 5} out of 5 stars">${stars(r.rating || 5)}</p>${reviewText(r.text)}<p class="rev-by"><b>${esc(r.name)}</b>${r.car ? ` \u00b7 ${esc(r.car)}` : ''}${r.when ? ` \u00b7 ${esc(r.when)}` : ''}<span class="rev-src${src === 'Google' ? ' ver' : ''}">${src === 'Google' ? '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10"/><path d="M5.5 10.4l3 3 6-6.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Verified Google review' : src}</span></p></div></article>`;
  const all = [...(g && g.reviews ? g.reviews.map(r => card(r, 'Google')) : []), ...(own.reviews || []).filter(r => r && r.text).map(r => card(r, r.source || 'VVM client'))];
  grid.innerHTML = all.length ? all.join('') : `<article class="rev rev-empty"><div class="rev-body"><p class="rev-stars" aria-hidden="true">★★★★★</p><p class="rev-text">Finished your detail? We would love to hear how we did!</p></div></article>`;
  const gs = (g && g.rating) ? g : own.googleSummary;   // live Google numbers when connected, otherwise the saved snapshot in reviews.json
  const link = own.googleReviewUrl || (g && g.url) || '';
  $('#revCta').innerHTML = link
    ? `<a class="cta" href="${esc(link)}" target="_blank" rel="noopener">Review us on Google</a><a class="cta alt" href="mailto:${esc(CONTACT_EMAIL)}?subject=My%20VVM%20Details%20review">Email us your review</a>`
    : `<a class="cta" href="mailto:${esc(CONTACT_EMAIL)}?subject=My%20VVM%20Details%20review">Send us your review</a><a class="cta alt" href="sms:+12406019451">Text us</a>`;
  document.querySelectorAll('#reviews .reveal').forEach(el => io.observe(el));

  // Carousel: an endless loop that keeps drifting on its own and never stops. Arrows and swipe still work.
  // Three identical sets sit side by side; when the drift reaches the end of the middle set it jumps back by one set (invisible).
  const vp = $('#revViewport'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = grid.children.length, loop = n > 3;
  if (loop) {
    const set = [...grid.children];
    for (let k = 0; k < 2; k++) set.forEach(c => { const x = c.cloneNode(true); x.setAttribute('aria-hidden', 'true'); grid.appendChild(x); });
  }
  const gap = () => parseFloat(getComputedStyle(grid).columnGap) || 0;
  const setW = () => loop ? grid.children[n].offsetLeft - grid.children[0].offsetLeft : 0;
  const step = () => { const c = grid.querySelector('.rev'); return c ? c.getBoundingClientRect().width + gap() : vp.clientWidth; };
  let S = setW(), pos = 0, lastSet = 0, hold = 0, touching = false, visible = false, last = performance.now();
  if (loop) { vp.scrollLeft = S; pos = lastSet = vp.scrollLeft; addEventListener('resize', () => { const r = vp.scrollLeft / (S || 1); S = setW(); vp.scrollLeft = r * S; pos = lastSet = vp.scrollLeft; }); }
  const arrow = dir => { hold = performance.now() + 1100; vp.scrollBy({ left: dir * step(), behavior: reduce ? 'auto' : 'smooth' }); };
  document.querySelectorAll('.rev-arrow').forEach(b => b.addEventListener('click', () => arrow(+b.dataset.dir)));
  vp.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { arrow(1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { arrow(-1); e.preventDefault(); } });
  const touchOn = () => { touching = true; }, touchOff = () => { touching = false; hold = performance.now() + 1500; };
  vp.addEventListener('touchstart', touchOn, { passive: true }); vp.addEventListener('touchend', touchOff, { passive: true }); vp.addEventListener('touchcancel', touchOff, { passive: true });
  vp.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') hold = performance.now() + 1500; });
  vp.addEventListener('wheel', () => { hold = performance.now() + 1500; }, { passive: true });
  new IntersectionObserver(es => visible = es[0].isIntersecting, { threshold: .15 }).observe(vp);
  if (loop) requestAnimationFrame(function tick(t) {
    const dt = Math.min(250, t - last); last = t;
    let moved = false;
    if (Math.abs(vp.scrollLeft - lastSet) > 1.5) pos = vp.scrollLeft;                    // someone moved it (arrow, swipe): follow, never fight it
    else if (visible && !document.hidden && !touching && t > hold && !reduce) { pos += 42 * dt / 1000; moved = true; }   // ~42 px a second, always
    if (pos >= 2 * S) { pos -= S; moved = true; } else if (pos < S * .5) { pos += S; moved = true; }               // endless
    if (moved) vp.scrollLeft = pos;
    lastSet = vp.scrollLeft;
    requestAnimationFrame(tick);
  });
})();

// Our Work: balanced columns. Photos keep their own shapes; only the last photo in a taller column is trimmed so every column ends on the same line.
(async function () {
  const g = document.querySelector('.gallery'); if (!g) return;
  // Photos the owner confirmed in admin (Homepage tab). Without them, the photos written in index.html stay.
  try {
    const r = await fetch('/api/site/gallery', { cache: 'no-cache' }); const d = r.ok ? await r.json() : null;
    if (d && Array.isArray(d.items) && d.items.length) g.innerHTML = d.items.map(p => `<figure class="reveal in"><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="${+p.width}" height="${+p.height}" loading="lazy" decoding="async"></figure>`).join('');
  } catch { /* keep the built-in photos */ }
  const figs = [...g.querySelectorAll('figure')]; let key = '';
  // Show 40% of the photos first; "Show more" reveals the rest
  const FIRST = Math.ceil(figs.length * 0.4); let expanded = false;
  const more = document.getElementById('galMore');
  if (more) more.addEventListener('click', () => {
    expanded = !expanded; more.textContent = expanded ? 'Show less' : 'Show more'; more.setAttribute('aria-expanded', String(expanded));
    key = ''; layout();
    if (!expanded) g.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  function visibleFigs() { return expanded ? figs : figs.slice(0, FIRST); }
  if (more && figs.length <= FIRST) more.parentElement.hidden = true;
  function layout() {
    const n = matchMedia('(max-width:900px)').matches ? 2 : 3, w = g.clientWidth, k = n + ':' + w;
    if (!w || k === key) return; key = k;
    const gap = n === 2 ? 10 : 14, cw = (w - gap * (n - 1)) / n;
    const items = visibleFigs().map(f => { const im = f.querySelector('img'); f.style.height = ''; f.classList.remove('crop'); return [f, cw * im.getAttribute('height') / im.getAttribute('width')]; });
    const place = (order, start) => { const cols = start.map(c => ({ f: [...c.f], h: c.h })); order.forEach(it => { const c = cols.reduce((a, b) => (b.h < a.h ? b : a)); c.f.push(it); c.h += it[1] + (c.f.length > 1 ? gap : 0); }); return cols; };
    const spread = cols => Math.max(...cols.map(c => c.h)) - Math.min(...cols.map(c => c.h));
    // Balance one batch of photos on top of the columns so far, keeping the batch in the order given only loosely (best fit wins)
    const fit = (order, start) => {
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      let cols = place(order, start), best = spread(cols);
      for (let i = 0; i < 3000 && best > 2; i++) {
        const o = order.slice(); for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; }
        const c = place(o, start), sp = spread(c); if (sp < best) { best = sp; cols = c; }
      }
      return cols;
    };
    const empty = Array.from({ length: n }, () => ({ f: [], h: 0 }));
    let cols = fit(items.slice(0, FIRST), empty);                       // the first batch is chosen for a good mix and stays on top
    if (expanded) cols = fit(items.slice(FIRST), cols);                  // the rest balance underneath
    const T = Math.min(...cols.map(c => c.h));
    g.textContent = ''; g.classList.add('gal-js');
    cols.forEach(c => {
      const d = document.createElement('div'); d.className = 'gcol';
      c.f.forEach(([f]) => d.appendChild(f));
      const [lf, lh] = c.f[c.f.length - 1], cut = c.h - T;
      if (cut > 1 && cut < lh * .6) { lf.style.height = (lh - cut) + 'px'; lf.classList.add('crop'); }
      g.appendChild(d);
    });
  }
  layout(); new ResizeObserver(() => { clearTimeout(layout.t); layout.t = setTimeout(layout, 60); }).observe(g); addEventListener('load', layout);
})();

/* ----- coupon codes (Book Now box and footer box) ----- */
// Checks a code with the server. A valid code takes the customer straight to the calendar.
// A friendly pop-up for a new client who came through a referral
function thankYouPopup(r) {
  document.querySelector('.vvm-pop')?.remove();
  const el = document.createElement('div');
  el.className = 'vvm-pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Thank you');
  el.innerHTML = `<div class="vvm-pop-card"><p class="vvm-pop-k">WELCOME TO THE FAMILY</p><h3>Thank you!</h3>
    <p>${esc(r.name)} sent you our way. You get <b>$20 off</b> your Full Factory Reset. We can't wait to make your vehicle shine.</p>
    <button type="button" class="vvm-pop-btn">Let's go</button></div>`;
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('.vvm-pop-btn')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(el);
  el.querySelector('.vvm-pop-btn').focus();
}
// "Congrats" pop-up when a code is accepted: shows the real amount saved (discount codes, membership, legacy coupons)
function redeemedPopup(cents, code) {
  if (!(cents > 0)) return;
  const amt = cents % 100 ? '$' + (cents / 100).toFixed(2) : '$' + (cents / 100);
  const old = document.querySelector('.vvm-pop');
  if (old) old.remove();
  const el = document.createElement('div');
  el.className = 'vvm-pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Coupon redeemed');
  el.innerHTML = `<div class="vvm-pop-card"><p class="vvm-pop-k">COUPON REDEEMED</p><h3>Congrats!</h3>
    <p class="vvm-pop-amt" aria-label="${esc(amt)} off">${esc(amt)}<small>OFF</small></p>
    <p>Your coupon${code ? ` <b>${esc(code)}</b>` : ''} is now redeemed. ${esc(amt)} comes off your booking.</p>
    <button type="button" class="vvm-pop-btn">Let's book</button></div>`;
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('.vvm-pop-btn')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(el);
  el.querySelector('.vvm-pop-btn').focus();
}
async function applyCoupon(code, msg, chosenId, opts) {
  if (!code) { msg.textContent = 'Type your code first.'; return; }
  msg.textContent = 'Checking…';
  let d;
  try { d = await api('/coupon?code=' + encodeURIComponent(code)); }
  catch (err) { msg.textContent = err.message || 'That code is not valid.'; return; }
  // Discount code (dollars off any booking): the normal cart stays, and the total goes down
  // Referral code from a client: $20 off a Full Factory Reset for a new client
  if (d.referral) {
    if (S.coupon) { msg.textContent = 'This code cannot be used with this booking offer.'; return; }
    S.referral = { code: d.code, name: d.referrerName || 'a friend', cents: d.amountCents };
    render();
    const again = $('#bkCouponMsg');
    if (again) again.textContent = `Referral code ${d.code} saved. $20 off applies to a Full Factory Reset.`;
    thankYouPopup(S.referral);
    return;
  }
  if (d.discount) {
    if (S.coupon) { msg.textContent = 'This code cannot be used with this booking offer.'; return; }
    S.discount = { code: d.code, amountCents: d.amountCents };
    render();
    const again = $('#bkCouponMsg');
    if (again) again.textContent = `${d.code} applied: $${(d.amountCents / 100).toFixed(0)} off your booking.`;
    if (!(opts && opts.quiet)) redeemedPopup(d.amountCents, d.code);
    return;
  }
  // Garage offers: the customer picks their vehicle size first
  if (d.garage_offer && d.size_options && !chosenId) {
    msg.innerHTML = `<b>${esc(d.code)}</b> works. Choose your vehicle size: <select id="couponSize">${d.size_options.map(v => `<option value="${esc(v.id)}" ${v.id === d.id ? 'selected' : ''}>${esc(v.label)} · ${money(v.priceCents)}</option>`).join('')}</select> <button type="button" class="mini" id="couponPick">Continue</button>`;
    $('#couponPick').addEventListener('click', () => applyCoupon(code, msg, $('#couponSize').value));
    return;
  }
  const pick = (d.garage_offer && d.size_options && d.size_options.find(v => v.id === chosenId)) || d;
  if (!S.services) { msg.textContent = 'Booking is still loading. Try again in a moment.'; return; }
  if (!useCoupon({ ...d, ...pick })) { msg.textContent = 'That service is not available to book right now.'; return; }
  $('#book').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  redeemedPopup(pick.savingCents || d.savingCents || ((pick.normalCents || d.normalCents || 0) - (pick.priceCents || d.priceCents || 0)), d.code);
  if (d.customer) {
    msg.textContent = `Welcome back, ${d.customer}!`;
    S.error = ''; S.step = 'welcome'; render();
    return;
  }
  // Garage offers: straight to the calendar
  msg.textContent = `Hello ${d.customer || 'there'}! Pick your day below.`;
  S.date = null; S.time = null; S.error = ''; S.step = 'date';
  await loadMonth();
}
// A link from the Garage (?coupon=CODE) fills the code into the booking box and checks it
(function couponFromLink() {
  const code = new URLSearchParams(location.search).get('coupon');
  if (!code) return;
  const check = () => {
    const input = $('#bkCode'), msg = $('#bkCouponMsg');
    if (!S.services || !input || !msg) return setTimeout(check, 200);
    input.value = code;
    applyCoupon(code, msg);
  };
  setTimeout(check, 200);
})();


/* Christmas promo on the cards: xmas.js calls this when the code is active. Each price shows crossed out with
   the price after the $ off (one code per booking, so it is the same amount off every service). */
window.vvmCardPromo = function (cents, until) {
  document.querySelectorAll('.sv-pr').forEach(el => {   // body-type prices only; Headlight and Engine Bay keep their regular price
    if (el.dataset.was) return;
    const m = el.textContent.replace(/,/g, '').match(/\$(\d+)/); if (!m) return;
    const was = +m[1] * 100, now = Math.max(0, was - cents);
    el.dataset.was = was;
    el.innerHTML = `<s>${money(was)}</s><span class="sv-now">${money(now)}</span>`;
    el.setAttribute('aria-label', `${money(was)}, now ${money(now)} with the Christmas code`);
  });
  document.querySelectorAll('.sv-sizes').forEach(el => {
    if (el.nextElementSibling?.classList.contains('sv-deal')) return;
    el.insertAdjacentHTML('afterend', `<p class="sv-deal">🎄 ${money(cents)} off till ${until}</p>`);
  });
  document.documentElement.classList.add('promo-on');
};
/* ---------- Service cards v4: "Show prices" turns the body types into prices; info buttons open the description ---------- */
document.querySelectorAll('.sv').forEach(card => {
  const show = card.querySelector('.sv-show[aria-pressed]');
  const setPriced = on => { card.classList.toggle('priced', on); if (show) show.setAttribute('aria-pressed', String(on)); };
  if (show) show.addEventListener('click', () => setPriced(!card.classList.contains('priced')));
  card.querySelector('.sv-sizes')?.addEventListener('click', () => setPriced(!card.classList.contains('priced')));
  const openers = card.querySelectorAll('.sv-i,.sv-more');
  const setOpen = on => { card.classList.toggle('open', on); openers.forEach(b => b.setAttribute('aria-expanded', String(on))); };
  openers.forEach(b => b.addEventListener('click', () => setOpen(!card.classList.contains('open'))));
  // tapping the open description (phones) closes it again
  card.querySelector('.sv-desc')?.addEventListener('click', () => { if (card.classList.contains('open') && card.querySelector('.sv-i')) setOpen(false); });
});

/* ---------- Every "Book" button lands on the booking form ----------
   Jump straight there, then re-check as photos above finish loading (phones move the page under a smooth scroll).
   Stops correcting the moment the customer touches or scrolls. */
function goBook() {
  const head = document.querySelector('#book .book-card'); if (!head) return;
  let stop = false;
  const halt = () => { stop = true; };
  ['touchstart', 'wheel', 'keydown', 'pointerdown'].forEach(ev => setTimeout(() => addEventListener(ev, halt, { once: true, passive: true }), 0));
  const place = () => { if (!stop) window.scrollTo({ left: 0, top: Math.max(0, head.getBoundingClientRect().top + scrollY - 88), behavior: 'instant' }); };
  place();
  [120, 400, 900, 1600].forEach(ms => setTimeout(place, ms));
}
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href="#book"], a[href="/#book"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
  if (!document.getElementById('book')) return;
  e.preventDefault();
  history.replaceState(null, '', '#book');
  setTimeout(goBook, 0);   // after the menu has closed
});
if (location.hash === '#book') addEventListener('load', goBook, { once: true });
