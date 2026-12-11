import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import { origin, pages, ready, operatorReady, analytics } from './src/data/site.mjs';

if (process.env.PUBLIC_RELEASE === '1' && !ready) throw new Error('Для публикации укажите корректный публичный Telegram username в src/data/site.mjs');
if (process.env.PUBLIC_RELEASE === '1' && !operatorReady) throw new Error('Для публикации укажите оператора персональных данных (operator.name): сайт собирает персональные данные (collectsPersonalData) в src/data/site.mjs');
if (analytics.metrikaId && !/^\d{5,12}$/.test(analytics.metrikaId)) throw new Error('analytics.metrikaId в src/data/site.mjs: нужен номер счётчика Метрики, только цифры');
for (const k of ['yandexVerification', 'googleVerification']) if (!/^[\w-]*$/.test(analytics[k])) throw new Error(`analytics.${k} в src/data/site.mjs: вставьте только значение content из мета-тега`);
// Markdown remains navigable as source files on GitHub; translate only local links for the web edition.
function publicationLinks() {
  const known = new Set(pages.map(p => p.slug));
  function visit(n) {
    if (['link','definition'].includes(n.type)) {
      const page = /^(?:\.\/)?([\w-]+)\.md(#.*)?$/.exec(n.url);
      if (page && known.has(page[1])) n.url = `/library/${page[1]}/${page[2] || ''}`;
      if (n.url === '../public/licenses/Apache-2.0.txt') n.url = '/licenses/Apache-2.0.txt';
    }
    n.children?.forEach(visit);
  }
  return visit;
}
export default defineConfig({ site: origin, output: 'static', trailingSlash: 'always', devToolbar:{enabled:false}, markdown:{processor:unified({remarkPlugins:[publicationLinks]})}, server:{host:'127.0.0.1'} });
