// Shared look for the Recent Jobs pages: the same immersive style as the town and service pages
// (public/styles.css), with the top bar, footer, Text / Call sheet and JSON-LD.
import Script from 'next/script';
import jobs from '../../server/job-posts.js';

export const SITE = jobs.SITE;
const TEL = '+12406019451';

export function Shell({ children, jsonLd = [] }) {
  return <div className="seo-x">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Montserrat:ital,wght@1,700;1,800;1,900&display=swap" precedence="default" />
    <link rel="stylesheet" href="/styles.css" precedence="default" />
    {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j).replace(/</g, '\\u003c') }} />)}
    <header className="legal-top">
      <a href="/" className="brand"><img src="/assets/logo.jpg" alt="VVM Details fox logo" /><span>VVM Details</span></a>
      <a href="/" className="legal-back">&larr; Back to site</a>
    </header>
    <main className="seo-main">{children}</main>
    <footer className="footer legal-foot">
      <div className="foot-inner">
        <p className="foot-brand">VVM Details</p>
        <p className="foot-area">Local to Calvert County, MD &middot; Serving DC, MD &amp; VA</p>
        <div className="foot-contact"><a className="foot-pill" href={`tel:${TEL}`}>Call or text (240) 601-9451</a></div>
        <nav className="foot-areas" aria-label="Areas we serve"><span>Mobile detailing in</span> {jobs.TOWNS.map(t => <a key={t.slug} href={`/${t.slug}`}>{t.name}</a>)}</nav>
        <nav className="foot-links" aria-label="Footer"><a href="/">Home</a><a href="/#services">Services</a><a href="/jobs">Recent Jobs</a><a href="/#book">Book Now</a><a href="/terms.html">Terms</a><a href="/privacy.html">Privacy Policy</a></nav>
        <p className="foot-copy">&copy; {new Date().getFullYear()} VVM Details. All rights reserved.</p>
      </div>
    </footer>
    <Script src="/contact-sheet.js" strategy="afterInteractive" />
  </div>;
}

export function Ctas() {
  return <div className="hero-btns seo-ctas"><a href="/#book" className="hero-book">Book my day</a><a href={`sms:${TEL}`} className="seo-alt" data-contact="">Text Us · 240-601-9451</a></div>;
}

export function Crumbs({ items }) {
  return <nav className="crumbs crumbs-dark" aria-label="Breadcrumb"><ol>{items.map(([n, u], i) => i === items.length - 1
    ? <li key={i} aria-current="page">{n}</li> : <li key={i}><a href={u}>{n}</a></li>)}</ol></nav>;
}

export function Collage({ photos }) {
  const ps = photos.slice(0, 4);
  while (ps.length && ps.length < 4) ps.push(ps[ps.length % photos.length]);
  return <div className="collage" aria-hidden="true">{ps.map((p, i) => <div key={i} className={`tile t${i + 1}`} style={{ '--img': `url(${p.src})` }} />)}</div>;
}

export const niceDate = d => d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';
export const crumbsLd = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });
