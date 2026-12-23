import { author, origin, telegramUrl, businessFaqs } from './site.mjs';

const abs = (path) => new URL(path, origin).href;

export const personNode = () => ({
  '@type': 'Person',
  '@id': abs('/#person'),
  name: author.name,
  url: abs('/'),
  image: abs(author.photo),
  jobTitle: 'Инженер-архитектор прямого внедрения (Forward Deployed Engineer)',
  description:
    'Основатель FDE Craft. Более 25 лет в ИТ и более 10 лет руководства инженерными командами: аудит и снижение серверных затрат, связка систем, закрытый ИИ по 152-ФЗ и веб-платформы под ключ.',
  sameAs: [telegramUrl, 'https://github.com/didaktikm'],
  email: `mailto:${author.email.user}@${author.email.domain}`
});

export const websiteNode = () => ({
  '@type': 'WebSite',
  '@id': abs('/#website'),
  url: abs('/'),
  name: 'FDE Craft',
  alternateName: 'FDE Craft — Павел Шекурдяев',
  inLanguage: 'ru-RU',
  publisher: { '@id': abs('/#person') }
});

export const faqNode = () => ({
  '@type': 'FAQPage',
  '@id': abs('/#faq'),
  mainEntity: businessFaqs.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.a
    }
  }))
});

export const breadcrumbNode = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: abs(path)
  }))
});

export const articleNode = (page) => {
  const isExternalTranslation = page.slug === 'roadmap';
  const node = {
    '@type': 'Article',
    '@id': abs(`/library/${page.slug}/#article`),
    headline: page.title,
    description: page.desc,
    url: abs(`/library/${page.slug}/`),
    inLanguage: 'ru-RU',
    isPartOf: { '@id': abs('/#website') },
    publisher: { '@id': abs('/#person') }
  };
  if (!isExternalTranslation && page.slug !== 'reading') {
    node.author = { '@id': abs('/#person') };
  }
  return node;
};

export const jsonLdGraph = (...nodes) => ({
  '@context': 'https://schema.org',
  '@graph': nodes.filter(Boolean)
});
