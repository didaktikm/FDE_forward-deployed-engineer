import { origin, pages, ready, author } from '../data/site.mjs';

// Автоматически собираем статические страницы из src/pages/, исключая служебные
// редиректы, страницу 404 и динамические шаблоны вида [slug].astro.
const staticModules = import.meta.glob('./**/*.astro');
const excludedRoutes = new Set(['/404/', '/brief/']);

const collectRoutes = (): string[] => {
  const routes = new Set<string>();
  for (const file of Object.keys(staticModules)) {
    if (file.includes('[')) continue;
    let route = file.replace(/^\.\//, '/').replace(/\.astro$/, '');
    if (route.endsWith('/index')) route = route.slice(0, -'/index'.length);
    route = route === '' ? '/' : `${route.replace(/\/$/, '')}/`;
    if (excludedRoutes.has(route)) continue;
    if (route === '/about/' && author.bio.length === 0) continue;
    routes.add(route);
  }
  for (const page of pages) {
    routes.add(`/library/${page.slug}/`);
  }
  // Отдельный SPA-сервис тренажёра проксируется Ingress по префиксу /trainer.
  routes.add('/trainer/');
  return [...routes].sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));
};

export const GET = () => {
  const urls = process.env.PUBLIC_RELEASE === '1' && ready ? collectRoutes() : [];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((path) => `<url><loc>${origin}${path}</loc></url>`).join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } }
  );
};
