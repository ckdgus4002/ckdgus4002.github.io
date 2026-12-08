"""Run python3 _layout/render.py after changing shared markup or assets."""
import re
from hashlib import sha256
from pathlib import Path
from textwrap import indent

layout = Path(__file__).resolve().parent
root = layout.parent
shared = root / "kr" / "ko"
header = (shared / "header.html").read_text().rstrip()
footer = (shared / "footer.html").read_text().rstrip()

# Keep the rendered links in each static page, including when JavaScript is off.
components = re.compile(
    r'^(?P<indent>[ \t]*)<(?P<tag>header|footer|main) class="site-(?P<kind>header|footer)"'
    r'(?P<attributes>[^>]*)>.*?</(?P=tag)>', re.MULTILINE | re.DOTALL
)


def render_component(match):
    tag, kind = match.group("tag", "kind")
    content = header if kind == "header" else footer.replace("{{heading}}", "h1" if tag == "main" else "h2")
    opening = f'<{tag} class="site-{kind}"{match["attributes"]}>'
    body = indent(content, "\t")
    if match["indent"].startswith(" "):
        body = body.expandtabs(2)
    return indent(f"{opening}\n{body}\n</{tag}>", match["indent"])


versions = {name: sha256((root / "assets" / name).read_bytes()).hexdigest()[:12]
            for name in ("site.css", "site.js", "content-data.js")}
for page in [*root.glob("*.html"), *(root / "kr").rglob("*.html")]:
    if page in (shared / "header.html", shared / "footer.html"):
        continue
    original = page.read_text()
    rendered = components.sub(render_component, original)
    for name, version in versions.items():
        rendered = re.sub(rf'/assets/{re.escape(name)}(?:\?v=[\w-]+)?', f"/assets/{name}?v={version}", rendered)
    if rendered != original:
        page.write_text(rendered)
