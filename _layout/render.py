"""Run python3 _layout/render.py after changing shared markup or assets."""
import re
from hashlib import sha256
from pathlib import Path
from textwrap import indent

layout = Path(__file__).resolve().parent
root = layout.parent
shared = root / "kr" / "ko"
header = (shared / "header.html").read_text().rstrip()
header_block = re.compile(
    r'^(?P<indent>[ \t]*)(?P<opening><header class="site-header"[^>]*>).*?</header>',
    re.MULTILINE | re.DOTALL,
)


def render_header(match):
    body = indent(header, "\t")
    if match["indent"].startswith(" "):
        body = body.expandtabs(2)
    return indent(f"{match['opening']}\n{body}\n</header>", match["indent"])


versions = {url: sha256((root / url.lstrip("/")).read_bytes()).hexdigest()[:12]
            for url in ("/site.css", "/site.js", "/kr/ko/portpolios/content-data.js")}
for page in [*root.glob("*.html"), *(root / "kr").rglob("*.html")]:
    if page == shared / "header.html":
        continue
    original = page.read_text()
    rendered = header_block.sub(render_header, original)
    for url, version in versions.items():
        rendered = re.sub(rf'(?<=["\']){re.escape(url)}(?:\?v=[\w-]+)?', f"{url}?v={version}", rendered)
    if rendered != original:
        page.write_text(rendered)
