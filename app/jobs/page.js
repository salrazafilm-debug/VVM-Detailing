// /jobs: every published Recent Job, newest first.
import jobs from '../../server/job-posts.js';
import { Shell, Ctas, Crumbs, Collage, niceDate, crumbsLd, SITE } from './job-ui';

export const dynamic = 'force-dynamic';
// Until the first job is published the page is kept out of Google (an empty page would only count against the site).
export async function generateMetadata() {
  const posts = await jobs.listPublished(null, 1);
  return {
    title: 'Recent Jobs | Mobile Auto Detailing in Calvert County | VVM',
    description: 'Real Jobs by VVM Mobile Detailing Across Calvert County, MD: the Car, the Service, the Town and Our Own Photos. FREE Travel + $25 OFF Locally.',
    alternates: { canonical: `${SITE}/jobs` },
    openGraph: { type: 'website', url: `${SITE}/jobs`, title: 'Recent Jobs | VVM Details', images: [`${SITE}/assets/og-image.png`] },
    ...(posts.length ? {} : { robots: { index: false, follow: true } }),
  };
}
// Real VVM work photos for the top of the page while there are fewer than 4 job photos.
const CLD = 'https://res.cloudinary.com/kwsr06pq/image/upload/f_auto,q_auto:eco,w_900/vvm/';
const FALLBACK = ['white-mercedes-c-class-front', 'red-interior-seats', 'black-lexus-is-front', 'white-leather-seats'].map(n => ({ src: CLD + n }));

export default async function JobsPage() {
  const posts = await jobs.listPublished();
  const crumbs = [['Home', '/'], ['Recent Jobs', '/jobs']];
  const own = posts.flatMap(p => p.photos || []);
  const heroPhotos = own.length >= 4 ? own.slice(0, 4) : [...own, ...FALLBACK].slice(0, 4);
  return <Shell jsonLd={[crumbsLd(crumbs)]}>
    <section className="hero seo-hero">
      {heroPhotos.length > 0 && <Collage photos={heroPhotos} />}
      <div className="hero-inner">
        <Crumbs items={crumbs} />
        <p className="eyebrow">Real Work · Calvert County</p>
        <h1 className="seo-title"><span className="st-a st-one">Recent Jobs</span></h1>
        <p className="seo-lede">Real details we finished across Calvert County: the car, the service, the town and our own photos.</p>
        <Ctas />
      </div>
    </section>
    <div className="seo-stage">
      <div className="mem-bg" aria-hidden="true"><i className="orb o1" /><i className="orb o2" /><i className="orb o3" /></div>
      {posts.length === 0
        ? <div className="legal-card"><section className="legal-sec"><h2>New Jobs Coming Soon</h2><p>We are adding our latest work here. Meanwhile, see our photos on the <a href="/#work">homepage</a>.</p></section></div>
        : <ul className="job-list">{posts.map(p => <li key={p.slug}><a className="job-card" href={`/jobs/${p.slug}`}>
            {p.photos?.[0] && <img src={p.photos[0].src} alt={p.photos[0].alt} width={p.photos[0].width} height={p.photos[0].height} loading="lazy" decoding="async" />}
            <span className="job-card-t">{p.title}</span>
            <span className="job-card-m">{p.town}, MD{p.job_date ? ` · ${niceDate(p.job_date)}` : ''}</span>
          </a></li>)}</ul>}
    </div>
  </Shell>;
}
