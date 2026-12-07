// /jobs/<slug>: one published Recent Job. Unknown or unpublished addresses are a real 404.
import { notFound } from 'next/navigation';
import jobs from '../../../server/job-posts.js';
import { Shell, Ctas, Crumbs, Collage, niceDate, crumbsLd, SITE } from '../job-ui';

export const dynamic = 'force-dynamic';

const descOf = p => {
  const s = `${p.title}. ${p.summary}`;
  return s.length > 155 ? s.slice(0, s.lastIndexOf(' ', 152)) + '…' : s;
};

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await jobs.getPublished(slug);
  if (!p) return { title: 'Job not found | VVM Details', robots: { index: false } };
  const url = `${SITE}/jobs/${p.slug}`;
  return {
    title: `${p.title} | VVM Details`,
    description: descOf(p),
    alternates: { canonical: url },
    openGraph: { type: 'article', url, title: p.title, description: descOf(p), images: (p.photos || []).slice(0, 1).map(x => x.src) },
  };
}

export default async function JobPage({ params }) {
  const { slug } = await params;
  const p = await jobs.getPublished(slug);
  if (!p) notFound();
  const service = jobs.serviceBy(p.service), town = jobs.townBy(p.town);
  const photos = p.photos || [];
  const crumbs = [['Home', '/'], ['Recent Jobs', '/jobs'], [p.title, `/jobs/${p.slug}`]];
  const article = {
    '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: descOf(p),
    datePublished: p.published_at, dateModified: p.updated_at || p.published_at, mainEntityOfPage: `${SITE}/jobs/${p.slug}`,
    image: photos.map(x => x.src), author: { '@id': `${SITE}/#business` }, publisher: { '@id': `${SITE}/#business` },
    about: { '@type': 'Service', name: p.service, provider: { '@id': `${SITE}/#business` }, areaServed: { '@type': 'Place', name: `${p.town}, MD` } },
  };
  return <Shell jsonLd={[article, crumbsLd(crumbs)]}>
    <section className="hero seo-hero">
      {photos.length > 0 && <Collage photos={photos} />}
      <div className="hero-inner">
        <Crumbs items={crumbs} />
        <p className="eyebrow">Recent Job{p.job_date ? ` · ${niceDate(p.job_date)}` : ''}</p>
        <h1 className="seo-title"><span className="st-a">{p.service}{p.vehicle ? ` on a ${p.vehicle}` : ''}</span> <span className="st-b"><span className="pl-in">in</span> <span className="pl pl-town">{p.town},</span> <span className="pl pl-st">MD</span></span></h1>
        <Ctas />
      </div>
    </section>
    <div className="seo-stage">
      <div className="mem-bg" aria-hidden="true"><i className="orb o1" /><i className="orb o2" /><i className="orb o3" /></div>
      <div className="legal-card">
        <section className="legal-sec"><h2>About This Job</h2>{p.summary.split(/\n+/).map((t, i) => <p key={i}>{t}</p>)}</section>
        <section className="legal-sec"><h2>The Details</h2><ul>
          <li><b>Service:</b> {service ? <a href={`/${service.slug}`}>{p.service}</a> : p.service}</li>
          {p.vehicle && <li><b>Vehicle:</b> {p.vehicle}</li>}
          <li><b>Where:</b> {town ? <a href={`/${town.slug}`}>{p.town}, MD</a> : `${p.town}, MD`} (we came to the customer)</li>
          {p.job_date && <li><b>Date:</b> {niceDate(p.job_date)}</li>}
        </ul></section>
      </div>
      {photos.length > 0 && <section className="seo-work"><p className="seo-kicker">Our Photos</p><h2 className="seo-holo">The Results</h2>
        <div className="seo-shots">{photos.map((x, i) => <figure key={i} className="seo-shot"><img src={x.src} alt={x.alt} width={x.width} height={x.height} loading={i < 3 ? 'eager' : 'lazy'} decoding="async" /></figure>)}</div>
        <a className="seo-more" href="/jobs">See more recent jobs &rarr;</a></section>}
      <section className="seo-cta"><h2>Want Results Like These{town ? ` in ${p.town}` : ''}?</h2><Ctas /><p className="muted">No deposit. We take payment only after we complete your service.</p></section>
    </div>
  </Shell>;
}
