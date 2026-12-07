const assert = require('node:assert/strict');
const fs = require('node:fs');
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://abc.supabase.co';
const jobs = require('../server/job-posts');

// Every service and town links to a page that the SEO builder really makes
const slugs = JSON.parse(fs.readFileSync(require.resolve('../scripts/seo-slugs.json'), 'utf8'));
for (const x of [...jobs.SERVICES, ...jobs.TOWNS]) assert.ok(slugs.includes(x.slug), `missing page for ${x.name}: ${x.slug}`);

// Title and address
const p = { service: 'Full Factory Reset', town: 'North Beach', vehicle: '2019 Toyota Camry' };
assert.equal(jobs.titleOf(p), 'Full Factory Reset on a 2019 Toyota Camry in North Beach, MD');
assert.equal(jobs.baseSlug(p), 'full-factory-reset-2019-toyota-camry-north-beach-md');
assert.equal(jobs.baseSlug({ service: 'Paint Enhancement + Ceramic Coating', town: 'Owings', vehicle: '' }), 'paint-enhancement-ceramic-coating-owings-md');

// Drafts only need a service and a town
assert.throws(() => jobs.validate({ town: 'Owings' }), /service/);
assert.throws(() => jobs.validate({ service: 'Interior Reset', town: 'Atlantis' }), /town/);
const d = jobs.validate({ service: 'Interior Reset', town: 'Owings' });
assert.deepEqual(d.photos, []);

// Publishing needs photos, a real description and the privacy check
const cld = { src: 'https://res.cloudinary.com/kwsr06pq/image/upload/f_auto/vvm/x', width: 700, height: 875 };
const full = { service: 'Interior Reset', town: 'Owings', vehicle: '2020 Honda CR-V', summary: 'Pet hair and stains on the back seats. Interior Reset with pet hair removal.', photos: [cld] };
assert.throws(() => jobs.validate({ ...full, photos: [] }, { publish: true }), /photo/);
assert.throws(() => jobs.validate({ ...full, summary: 'Nice.' }, { publish: true }), /description/);
assert.throws(() => jobs.validate(full, { publish: true }), /privacy/);
const ok = jobs.validate({ ...full, privacy_ok: true }, { publish: true });
assert.equal(ok.photos[0].alt, 'Interior Reset on a 2020 Honda CR-V, detailed by VVM');

// Photos from anywhere else are refused, and at most 8
assert.throws(() => jobs.validate({ ...full, photos: [{ src: 'https://evil.example/x.jpg', width: 10, height: 10 }] }), /not valid/);
assert.throws(() => jobs.validate({ ...full, photos: Array(9).fill(cld) }), /8 photos/);

console.log('job-posts tests passed');
