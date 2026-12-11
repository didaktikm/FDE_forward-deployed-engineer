import { origin, ready } from '../data/site.mjs';
// Clean-param понимает Яндекс: ссылки с UTM-метками не считаются отдельными страницами.
export const GET = () => new Response(process.env.PUBLIC_RELEASE === '1' && ready ? `User-agent: *\nAllow: /\nDisallow: /api/\nClean-param: utm_source&utm_medium&utm_campaign&utm_content&utm_term&yclid&gclid\n\nSitemap: ${origin}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
