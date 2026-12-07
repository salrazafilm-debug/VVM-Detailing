// Sitemap of the Recent Jobs pages (listed in robots.txt next to the main sitemap).
import jobs from '../../server/job-posts.js';
export const dynamic = 'force-dynamic';
export async function GET() {
  return new Response(await jobs.sitemapXml(), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } });
}
