"""Check generated routes, internal references, reader navigation and release metadata."""
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree as ET


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids, self.refs, self.canon = set(), [], []
        self.h1 = 0
        self.lang = self.robots = None
        self.feed(path.read_text(encoding='utf-8'))

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids, ('duplicate id', a['id'])
            self.ids.add(a['id'])
        if tag == 'html': self.lang = a.get('lang')
        if tag == 'h1': self.h1 += 1
        if tag == 'meta' and a.get('name') == 'robots': self.robots = a.get('content')
        if tag == 'link' and a.get('rel') == 'canonical': self.canon.append(a['href'])
        for attr in ('src', 'href'):
            if attr in a: self.refs.append(a[attr])


def verify(root):
    # Файлы подтверждения поисковиков (yandex_*.html, google*.html) отдаются как есть, это не страницы сайта.
    pages = {p.relative_to(root).as_posix(): Page(p) for p in root.rglob('*.html') if not (p.parent == root and p.name.startswith(('yandex_', 'google')))}
    expected = {'index.html','404.html','about/index.html','engineers/index.html','rights/index.html','library/index.html','privacy/index.html','brief/index.html'}
    expected.update(f'library/{slug}/index.html' for slug in ['role','practice','market','glossary','reading','roadmap'])
    assert expected <= pages.keys(), expected - pages.keys()
    public = 'Disallow: /' not in (root/'robots.txt').read_text().splitlines()
    sitemap = {e.text for e in ET.parse(root/'sitemap.xml').iter() if e.tag.endswith('}loc')}
    advertised = set()
    checked = 0
    for src, page in pages.items():
        assert page.lang == 'ru' and page.h1 == 1, (src, page.lang, page.h1)
        canonical = 'https://fdecraft.ru/' + src.removesuffix('index.html')
        if public and src not in ('404.html', 'brief/index.html'):
            assert page.canon == [canonical] and page.robots == 'index,follow', src
            advertised.add(canonical)
        else: assert page.robots == 'noindex,nofollow', src
        for ref in page.refs:
            url = urlsplit(urljoin('/' + src, ref))
            if url.scheme or url.netloc: continue
            to = unquote(url.path).lstrip('/')
            # /trainer/ is a separate service routed by the Ingress, not part of this build.
            if to == 'trainer/' or to.startswith('trainer/'): checked += 1; continue
            if not to or to.endswith('/') or (root/to).is_dir():
                to += 'index.html' if not to or to.endswith('/') else '/index.html'
            assert (root/to).is_file(), (src, ref, to)
            if url.fragment and to in pages:
                assert unquote(url.fragment) in pages[to].ids, (src, ref, 'unknown anchor')
            checked += 1
    if public:
        advertised.add('https://fdecraft.ru/trainer/')
    assert sitemap == advertised, (sitemap, advertised)
    home = pages['index.html']
    assert {'qbox', 'quiz', 'sys'} <= home.ids, 'quiz or diagram missing on home'
    home_refs = {urljoin('/index.html', ref) for ref in home.refs}
    assert any(r == '/home.js' or (r.startswith('/_astro/') and r.endswith('.js')) for r in home_refs) and '/privacy/' in home_refs, 'home script or privacy link missing'
    assert 'privacy/index.html' in pages and 'brief/index.html' in pages
    assert not (root/'brief-form.js').exists() and not (root/'brief.txt').exists()
    assert '/licenses/Apache-2.0.txt' in {urljoin('/rights/index.html', ref) for ref in pages['rights/index.html'].refs}
    print(f'{len(pages)} HTML pages, {checked} internal references, release={public}: OK')


if __name__ == '__main__':
    verify(Path(sys.argv[1] if len(sys.argv)>1 else 'dist').resolve())
