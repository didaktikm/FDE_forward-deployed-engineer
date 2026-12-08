"""Make an offline review ZIP: source tree + preview/index.html (no server needed)."""
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile, ZIP_DEFLATED
import posixpath
import re
from check_site import verify

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
FILES = ['README.md', 'DESIGN.md', 'THIRD_PARTY_NOTICES.md', '.gitignore', '.dockerignore', 'Dockerfile', 'compose.yaml', 'astro.config.mjs', 'package.json', 'bun.lock']
DIRS = ['src', 'content', 'docs', 'public', 'scripts', 'docker', 'charts', '.github/workflows']


def relative_html(page):
    def local(match):
        name, url = match.groups()
        u = urlsplit(url)
        if u.netloc: return match[0]
        dest = u.path.removeprefix('/')
        if not dest or dest.endswith('/'): dest += 'index.html'
        rel = posixpath.relpath(dest, page.parent.as_posix())
        return f'{name}="{rel}' + (f'?{u.query}' if u.query else '') + (f'#{u.fragment}' if u.fragment else '') + '"'
    return re.sub(r'(href|src)="(/[^"<>]*)"', local, (DIST/page).read_text(encoding='utf-8'))


if __name__ == '__main__':
    verify(DIST)
    archive = ROOT/'fdecraft-telegram-brief.zip'
    with ZipFile(archive, 'w', compression=ZIP_DEFLATED) as z:
        for path in [*(ROOT/f for f in FILES), *(p for d in DIRS for p in (ROOT/d).rglob('*') if p.is_file() and p.suffix not in {'.pyc'} and not p.name.startswith('.'))]:
            z.write(path, 'fdecraft/'+path.relative_to(ROOT).as_posix())
        for path in DIST.rglob('*'):
            if not path.is_file(): continue
            page = path.relative_to(DIST)
            if path.suffix=='.html': z.writestr('fdecraft/preview/'+page.as_posix(),relative_html(page))
            else: z.write(path,'fdecraft/preview/'+page.as_posix())
    print(archive.name)
