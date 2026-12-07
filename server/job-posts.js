// Recent Jobs: short public pages about real completed jobs (service, town, vehicle, the owner's photos).
// The owner writes them in admin (Recent Jobs tab) and nothing is public until PUBLISH, which also requires the
// privacy check (no plates, house numbers, faces or customer names). Customer records are never read here.
// Public pages: app/jobs (list), app/jobs/[slug] (one job), app/jobs-sitemap.xml.
const { createClient } = require('@supabase/supabase-js');
const { customerContext, requireAdmin, responseError, config } = require('./garage-auth');
const { allowedSrc } = require('./site-gallery');

const json = (data, status = 200, headers) => Response.json(data, { status, headers });
const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const SITE = 'https://www.vvmdetails.com';
const MAX_PHOTOS = 8;

// Must match the pages built by scripts/build-seo-pages.py (tests/job-posts.test.js checks every slug exists).
const SERVICES = [
  { name: 'Full Factory Reset', slug: 'full-factory-reset-calvert-county-md' },
  { name: 'Interior Reset', slug: 'interior-car-detailing-calvert-county-md' },
  { name: 'Exterior Reset', slug: 'mobile-car-wash-calvert-county-md' },
  { name: 'Paint Enhancement + Ceramic Coating', slug: 'ceramic-coating-calvert-county-md' },
  { name: 'Headlight Restoration', slug: 'headlight-restoration-calvert-county-md' },
  { name: 'Boat Detailing', slug: 'boat-detailing-calvert-county-md' },
];
const TOWNS = [
  { name: 'Chesapeake Beach', slug: 'mobile-detailing-chesapeake-beach-md' },
  { name: 'North Beach', slug: 'mobile-detailing-north-beach-md' },
  { name: 'Prince Frederick', slug: 'mobile-detailing-prince-frederick-md' },
  { name: 'Huntingtown', slug: 'mobile-detailing-huntingtown-md' },
  { name: 'Dunkirk', slug: 'mobile-detailing-dunkirk-md' },
  { name: 'Lusby', slug: 'mobile-detailing-lusby-md' },
  { name: 'Sunderland', slug: 'mobile-detailing-sunderland-md' },
  { name: 'Friendship', slug: 'mobile-detailing-friendship-md' },
  { name: 'Owings', slug: 'mobile-detailing-owings-md' },
];
const serviceBy = n => SERVICES.find(s => s.name === n) || null;
const townBy = n => TOWNS.find(t => t.name === n) || null;

const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
// "Full Factory Reset on a 2019 Toyota Camry in North Beach, MD"
const titleOf = p => `${p.service}${p.vehicle ? ` on a ${p.vehicle}` : ''} in ${p.town}, MD`;
// full-factory-reset-2019-toyota-camry-north-beach-md
const baseSlug = p => slugify(`${p.service.replace('+', '')} ${p.vehicle || ''} ${p.town} md`).slice(0, 90).replace(/-$/, '');

function adminDb() {
  const { url, secret } = config();
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Checks one post from the admin form. publish=true adds the stricter publishing rules.
function validate(raw, { publish = false } = {}) {
  const p = {
    service: clean(raw?.service, 60), town: clean(raw?.town, 40), vehicle: clean(raw?.vehicle, 60),
    job_date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw?.job_date || '')) ? raw.job_date : null,
    summary: clean(raw?.summary, 1200),
    privacy_ok: raw?.privacy_ok === true,
  };
  if (!serviceBy(p.service)) throw bad('Choose the service.');
  if (!townBy(p.town)) throw bad('Choose the town.');
  const photos = Array.isArray(raw?.photos) ? raw.photos : [];
  if (photos.length > MAX_PHOTOS) throw bad(`Use ${MAX_PHOTOS} photos or fewer.`);
  p.photos = photos.map(it => {
    const width = Math.round(Number(it?.width)), height = Math.round(Number(it?.height));
    if (!allowedSrc(it?.src) || !(width > 0 && width <= 6000) || !(height > 0 && height <= 6000)) throw bad('One of the photos is not valid. Remove it and try again.');
    return { src: String(it.src), alt: clean(it.alt, 140) || `${p.service}${p.vehicle ? ` on a ${p.vehicle}` : ''}, detailed by VVM`, width, height };
  });
  if (publish) {
    if (!p.photos.length) throw bad('Add at least one photo before publishing.');
    if (p.summary.length < 40) throw bad('Write a short description (at least a sentence or two) before publishing.');
    if (!p.privacy_ok) throw bad('Tick the privacy check before publishing: no license plates, house numbers, faces or customer names in the photos or text.');
  }
  return p;
}

async function uniqueSlug(db, base, id) {
  for (let n = 1; n <= 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const { data } = await db.from('job_posts').select('id').eq('slug', slug).maybeSingle();
    if (!data || data.id === id) return slug;
  }
  throw bad('Could not make a page address. Change the vehicle text and try again.');
}

// ---------- public ----------
// Public reads never throw: no database (or no table yet) means "no jobs", never a broken page.
async function listPublished(db, limit = 60) {
  try {
    const { data, error } = await (db || adminDb()).from('job_posts').select('slug,title,service,town,vehicle,job_date,summary,photos,published_at')
      .eq('status', 'published').order('published_at', { ascending: false }).limit(limit);
    return error ? [] : (data || []);
  } catch { return []; }
}
async function getPublished(slug, db) {
  if (!/^[a-z0-9-]{3,100}$/.test(String(slug || ''))) return null;
  try {
    const { data, error } = await (db || adminDb()).from('job_posts').select('*').eq('slug', slug).eq('status', 'published').maybeSingle();
    return error ? null : data;
  } catch { return null; }
}
async function sitemapXml() {
  let rows = [];
  rows = await listPublished(null, 500);
  // The list page is only listed once a job is published (it is noindex while empty).
  const urls = (rows.length ? [`  <url><loc>${SITE}/jobs</loc><priority>0.7</priority></url>`] : [])
    .concat(rows.map(r => `  <url><loc>${SITE}/jobs/${r.slug}</loc><lastmod>${String(r.published_at || '').slice(0, 10)}</lastmod><priority>0.6</priority></url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

// ---------- admin ----------
const adminGet = async req => {
  try {
    const ctx = await requireAdmin(await customerContext(req));
    const { data, error } = await ctx.admin.from('job_posts').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) return json({ posts: [], setup_needed: true, services: SERVICES.map(s => s.name), towns: TOWNS.map(t => t.name) });
    return json({ posts: data || [], services: SERVICES.map(s => s.name), towns: TOWNS.map(t => t.name) });
  } catch (e) { return responseError(e); }
};

const adminPost = async req => {
  try {
    const ctx = await requireAdmin(await customerContext(req));
    const b = await req.json().catch(() => ({}));
    const db = ctx.admin;
    const now = new Date().toISOString();
    if (b.action === 'save' || b.action === 'publish') {
      const id = b.post?.id || null;
      const { data: cur } = id ? await db.from('job_posts').select('id,slug,status,published_at').eq('id', id).maybeSingle() : { data: null };
      if (id && !cur) throw bad('That job was not found. Refresh and try again.', 404);
      // Saving a job that is already live changes the live page, so the publishing rules (privacy check) apply too.
      const live = cur?.status === 'published';
      const publish = b.action === 'publish' || live;
      const p = validate(b.post, { publish });
      const row = { ...p, title: titleOf(p), updated_at: now };
      // The address is fixed once a job has been published, so links never break.
      row.slug = cur?.published_at ? cur.slug : await uniqueSlug(db, baseSlug(p), id);
      if (publish) { row.status = 'published'; row.published_at = cur?.published_at || now; }
      else if (!cur) row.status = 'draft';
      const q = cur ? db.from('job_posts').update(row).eq('id', id) : db.from('job_posts').insert(row);
      const { data, error } = await q.select('*').single();
      if (error) throw bad('Could not save. Run the Recent Jobs update in Supabase first.', 503);
      return json({ ok: true, post: data, message: live ? `Saved. Your changes are live: ${SITE}/jobs/${data.slug}` : publish ? `Published: ${SITE}/jobs/${data.slug}` : 'Draft saved. It is not on the website until you tap PUBLISH.' });
    }
    if (b.action === 'unpublish' || b.action === 'delete') {
      if (!b.id) throw bad('Missing job.');
      const q = b.action === 'delete' ? db.from('job_posts').delete().eq('id', b.id) : db.from('job_posts').update({ status: 'draft', updated_at: now }).eq('id', b.id);
      const { error } = await q;
      if (error) throw bad('Could not change the job.', 503);
      return json({ ok: true, message: b.action === 'delete' ? 'Job deleted.' : 'Job hidden from the website. It is a draft again.' });
    }
    throw bad('Unknown action.');
  } catch (e) { return responseError(e); }
};

module.exports = { SERVICES, TOWNS, serviceBy, townBy, slugify, titleOf, baseSlug, validate, listPublished, getPublished, sitemapXml, adminGet, adminPost, SITE };
