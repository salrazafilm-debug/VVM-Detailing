import jobs from '../../../../server/job-posts.js';
export const dynamic = 'force-dynamic';
export async function GET(req) { return jobs.adminGet(req); }
export async function POST(req) { return jobs.adminPost(req); }
