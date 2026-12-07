// "Text Us" buttons ([data-contact]) open a small sheet to Text or Call VVM.
// Without <dialog> support (or without JavaScript) the button keeps working as a plain sms: link.
(function () {
  if (typeof HTMLDialogElement !== 'function') return;
  var TEL = '+12406019451';
  var d;
  function sheet() {
    if (d) return d;
    d = document.createElement('dialog');
    d.className = 'csheet';
    d.setAttribute('aria-labelledby', 'csheet-t');
    d.innerHTML =
      '<form method="dialog"><button class="csheet-x" aria-label="Close">×</button></form>' +
      '<p class="csheet-k">VVM Mobile Detailing</p>' +
      '<h2 id="csheet-t" class="csheet-t">Text or Call Us</h2>' +
      '<p class="csheet-n">(240) 601-9451</p>' +
      '<div class="csheet-btns">' +
      '<a class="csheet-b csheet-sms" href="sms:' + TEL + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/></svg>Text Us</a>' +
      '<a class="csheet-b csheet-tel" href="tel:' + TEL + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5l3 3-1.9 2.4a12 12 0 0 0 5.4 5.4l2.4-1.9 3 3-2 2.6C11.7 18.3 5.7 12.3 4 7.5z"/></svg>Call Us</a>' +
      '</div>' +
      '<p class="csheet-s">No deposit · Pay when we finish</p>';
    // tap outside the card closes it
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    document.body.appendChild(d);
    return d;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-contact]');
    if (!a) return;
    e.preventDefault();
    sheet().showModal();
  });
})();

// Rating cards ([data-live-rating]): show Google's live star rating once Google reviews are connected
// (/api/reviews, cached 6 h on the server). The review count is never shown. Until then the saved 5.0 stays.
(function () {
  var els = document.querySelectorAll('[data-live-rating]');
  if (!els.length || !window.fetch) return;
  fetch('/api/reviews').then(function (r) { return r.json(); }).then(function (d) {
    var g = d && d.google;
    if (!g || typeof g.rating !== 'number') return;
    var txt = g.rating.toFixed(1) + '\u2605';
    els.forEach(function (el) { el.textContent = txt; });
  }).catch(function () {});
})();

// Membership "Activate" buttons ([data-activate]): explain how the $100+ coupon activates.
(function () {
  if (typeof HTMLDialogElement !== 'function') return;
  var d;
  function sheet() {
    if (d) return d;
    var book = (location.pathname === '/' || location.pathname === '/index.html') ? '#book' : '/#book';
    d = document.createElement('dialog');
    d.className = 'csheet';
    d.setAttribute('aria-labelledby', 'act-t');
    d.innerHTML =
      '<form method="dialog"><button class="csheet-x" aria-label="Close">×</button></form>' +
      '<p class="csheet-k">VVM Membership</p>' +
      '<h2 id="act-t" class="csheet-t">Activate Your Membership</h2>' +
      '<p class="csheet-p">To activate your membership for <b>$100+ OFF</b> your next booking, book the <b>“Full Factory Reset”</b> and it will <b>automatically activate</b> once complete!</p>' +
      '<div class="csheet-btns">' +
      '<a class="csheet-b csheet-sms" href="' + book + '">Book Full Factory Reset</a>' +
      '<button type="button" class="csheet-b csheet-tel" data-close>Got It</button>' +
      '</div>';
    d.addEventListener('click', function (e) {
      if (e.target === d || (e.target.closest && e.target.closest('[data-close]'))) d.close();
      if (e.target.closest && e.target.closest('a.csheet-sms')) d.close();
    });
    document.body.appendChild(d);
    return d;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-activate]');
    if (!b) return;
    e.preventDefault();
    sheet().showModal();
  });
})();

// Drop-down buttons ([data-drop="id"]): show or hide the panel with that id (used by the homepage GIFT NOW button).
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-drop]');
  if (!b) return;
  var el = document.getElementById(b.getAttribute('data-drop'));
  if (!el) return;
  var open = el.hidden;
  el.hidden = !open;
  b.setAttribute('aria-expanded', String(open));
  if (open) setTimeout(function () { el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }, 60);
});
