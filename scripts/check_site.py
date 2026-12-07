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
    pages = {p.relative_to(root).as_posix(): Page(p) for p in root.rglob('*.html')}
    expected = {'index.html','404.html','rights/index.html','library/index.html'}
    expected.update(f'library/{slug}/index.html' for slug in ['role','practice','market','glossary','reading','roadmap'])
    assert expected <= pages.keys(), expected - pages.keys()
    public = 'Disallow: /' not in (root/'robots.txt').read_text()
    sitemap = {e.text for e in ET.parse(root/'sitemap.xml').iter() if e.tag.endswith('}loc')}
    advertised = set()
    checked = 0
    for src, page in pages.items():
        assert page.lang == 'ru' and page.h1 == 1, (src, page.lang, page.h1)
        canonical = 'https://fdecraft.ru/' + src.removesuffix('index.html')
        if public and src != '404.html':
            assert page.canon == [canonical] and page.robots == 'index,follow', src
            advertised.add(canonical)
        else: assert page.robots == 'noindex,nofollow', src
        for ref in page.refs:
            url = urlsplit(urljoin('/' + src, ref))
            if url.scheme or url.netloc: continue
            to = unquote(url.path).lstrip('/')
            if not to or to.endswith('/') or (root/to).is_dir():
                to += 'index.html' if not to or to.endswith('/') else '/index.html'
            assert (root/to).is_file(), (src, ref, to)
            if url.fragment and to in pages:
                assert unquote(url.fragment) in pages[to].ids, (src, ref, 'unknown anchor')
            checked += 1
    assert sitemap == advertised, (sitemap, advertised)
    assert 'brief/index.html' in pages and not (root/'brief.txt').exists()
    brief = pages['brief/index.html']
    assert {f'answer-{i}' for i in range(1, 7)} <= brief.ids
    home = pages['index.html']
    assert {'first-check', 'practice', 'brief', 'for-managers', 'for-engineers'} <= home.ids
    home_refs = {urljoin('/index.html', ref) for ref in home.refs}
    assert home_refs & {'/brief/', '/brief/index.html'}
    drafts = {ref for ref in home_refs if urlsplit(ref).hostname == 't.me' and urlsplit(ref).query}
    assert len(drafts) == 3 and all(ref.split('?', 1)[0] in home_refs for ref in drafts), 'Telegram drafts and direct contact'
    for src, resource in [('brief/index.html', '/brief-form.js'), ('rights/index.html', '/licenses/Apache-2.0.txt')]:
        assert resource in {urljoin('/' + src, ref) for ref in pages[src].refs}, (src, resource)
    print(f'{len(pages)} HTML pages, {checked} internal references, release={public}: OK')


if __name__ == '__main__':
    verify(Path(sys.argv[1] if len(sys.argv)>1 else 'dist').resolve())
