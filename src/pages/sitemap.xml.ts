import { origin, pages, ready, author, metrikaOn } from '../data/site.mjs';
export const GET = () => {
  const urls = process.env.PUBLIC_RELEASE === '1' && ready ? ['/', '/library/', ...pages.map(p => `/library/${p.slug}/`), ...(author.bio.length ? ['/about/'] : []), '/rights/', '/privacy/', ...(metrikaOn ? ['/consent/'] : [])] : [];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(path => `<url><loc>${origin}${path}</loc></url>`).join('')}</urlset>`, {headers:{'Content-Type':'application/xml'}});
};
