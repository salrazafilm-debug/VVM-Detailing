// Christmas season offer (homepage): a pop-up on the first visit and a banner under the hero.
// Shown ONLY while the code is really active in the coupon system (checked with /api/coupon, which does not use it up),
// so the site never promises a code that does not work. "Thank You" saves the code on this device and applies it
// automatically in the booking box (also on later visits). Hidden from January 1, 2027.
(function xmasPromo() {
  var P = { code: 'VVM50', until: '2027-01-01T00:00:00' };
  if (new Date() >= new Date(P.until)) return;
  if (typeof api !== 'function' || typeof applyCoupon !== 'function') return;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var amt = '$50';

  api('/coupon?code=' + encodeURIComponent(P.code)).then(function (d) {
    if (!d || !d.discount) return;
    amt = '$' + Math.round(d.amountCents / 100);
    var banner = document.getElementById('xmasBanner');
    if (banner) {
      banner.querySelectorAll('[data-xmas-amt]').forEach(function (e) { e.textContent = amt; });
      banner.hidden = false;
      if (get('vvmPromo') === P.code) claimedBanner();
    }
    if (get('vvmPromo') === P.code) applyWhenReady();
    else if (!get('vvmXmasSeen')) setTimeout(show, 1400);
  }).catch(function () {});

  // Puts the code in the booking box once booking has loaded. Quiet: no second pop-up.
  function applyWhenReady() {
    var tries = 0;
    (function go() {
      // The coupon box only shows at the last checkout step, so the code goes straight onto the booking;
      // the "Your booking" total then shows it, and the box is filled in when it appears.
      if (typeof S === 'undefined' || !S.services) { if (tries++ < 200) setTimeout(go, 300); return; }
      if (S.discount && S.discount.code === P.code) return;
      if (S.coupon || S.discount) return;   // a Garage offer or another code is already in use: keep it
      var msg = document.getElementById('bkCouponMsg') || { textContent: '' };
      var input = document.getElementById('bkCode');
      if (input) input.value = P.code;
      applyCoupon(P.code, msg, undefined, { quiet: true });
    })();
  }
  function claim() {
    set('vvmPromo', P.code); set('vvmXmasSeen', '1');
    claimedBanner();
    applyWhenReady();
  }
  function claimedBanner() {
    var b = document.getElementById('xmasBanner');
    if (!b) return;
    b.classList.add('is-claimed');
    var btn = b.querySelector('[data-xmas-claim]');
    if (btn) { btn.textContent = '✓ Saved for checkout'; btn.setAttribute('aria-disabled', 'true'); }
  }
  function toBook() {
    var el = document.getElementById('book');
    if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-xmas-claim]');
    if (!b) return;
    if (get('vvmPromo') !== P.code) claim();
    toBook();
  });

  function show() {
    set('vvmXmasSeen', '1');
    var flakes = '';
    for (var i = 0; i < 26; i++) flakes += '<i style="--x:' + Math.round(Math.random() * 100) + '%;--d:' + (6 + Math.random() * 6).toFixed(1) + 's;--w:' + (0 - Math.random() * 10).toFixed(1) + 's;--s:' + (3 + Math.random() * 5).toFixed(1) + 'px"></i>';
    var el = document.createElement('div');
    el.className = 'xm-pop';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'xm-t');
    el.innerHTML =
      '<div class="xm-card">' +
        '<div class="xm-snow" aria-hidden="true">' + flakes + '</div>' +
        '<div class="xm-lights" aria-hidden="true"></div>' +
        '<button type="button" class="xm-x" aria-label="Close">×</button>' +
        '<div class="xm-logo" aria-hidden="true"><img src="/assets/vvm-fox.webp" alt="" width="360" height="300">' +
          '<svg class="xm-hat" viewBox="0 0 64 48"><path d="M6 40C14 18 30 6 50 8c-6 8-6 18-4 28z" fill="#d7263d"/><path d="M50 8c6 2 8 8 6 12" fill="none" stroke="#b81d33" stroke-width="4" stroke-linecap="round"/><circle cx="56" cy="22" r="6" fill="#fff"/><rect x="2" y="36" width="50" height="11" rx="5.5" fill="#fff"/></svg></div>' +
        '<p class="xm-k">✨ A Christmas Gift From VVM ✨</p>' +
        '<h2 id="xm-t" class="xm-t">Here’s <span class="xm-amt">' + amt + '</span> <span class="xm-off">OFF</span></h2>' +
        '<p class="xm-sub">for the Christmas Season!</p>' +
        '<p class="xm-p">Our gift to you. Tap <b>Thank You</b> and it’s applied <b>automatically at checkout</b>.</p>' +
        '<button type="button" class="xm-btn">Thank You! 🎁</button>' +
        '<button type="button" class="xm-no">No thanks</button>' +
        '<p class="xm-fine">One discount per booking. Christmas season offer.</p>' +
      '</div>';
    function close() { el.classList.add('is-out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, reduce ? 0 : 250); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    el.addEventListener('click', function (e) {
      if (e.target.closest('.xm-btn')) { claim(); close(); setTimeout(toBook, 120); return; }
      if (e.target === el || e.target.closest('.xm-x') || e.target.closest('.xm-no')) close();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(el);
    el.querySelector('.xm-btn').focus();
  }
})();
