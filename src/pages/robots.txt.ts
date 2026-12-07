import { origin, ready } from '../data/site.mjs';
export const GET = () => new Response(process.env.PUBLIC_RELEASE === '1' && ready ? `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
