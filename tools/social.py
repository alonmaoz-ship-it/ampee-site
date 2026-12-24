#!/usr/bin/env python3
"""ampee's own pages elsewhere: the one list the site's footers and Organization data come from.

build_blog.py and build_videos.py import it. The homepage, /security/ and /mcp/ are written by hand, so
`python3 tools/social.py` checks that every page with a footer names every page listed here, in the footer
and in the Organization's sameAs, and that llms.txt and index.md list them too. When a page is added or
moves: change SOCIAL, run the two builds, update the three hand-written pages, llms.txt and index.md, run
this check, then make the same change in the ampee repo (backend/app/social_links.py).

Use the plain public address, with no tracking parts, and only for pages that ampee runs itself.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

STORES = [
    "https://apps.apple.com/app/id6787160832",
    "https://play.google.com/store/apps/details?id=io.ampee.app",
]
SOCIAL = [
    ("YouTube", "https://www.youtube.com/channel/UCx0sWiWxPe1uFBrGyN0pp4A"),  # @ampeellc
    ("Facebook", "https://www.facebook.com/people/Ampee/61597774057856/"),
    ("Instagram", "https://www.instagram.com/ampeellc/"),
    ("LinkedIn", "https://www.linkedin.com/company/ampee"),
]
SAME_AS = STORES + [url for _, url in SOCIAL]

def icon_link(name: str, url: str, attrs: str = 'rel="me"') -> str:
    """An icon that says where it goes: aria-label for screen readers and crawlers, title for a mouse."""
    return (f'<a href="{url}" {attrs} aria-label="ampee on {name}" title="{name}">'
            f'<svg width="17" height="17" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><use href="/images/social.svg#{name.lower()}"/></svg></a>')


# Icon row at the end of the footer on every page that uses blog.css.
FOOTER_SOCIAL = "\n".join(
    ['    <nav class="footer-social" aria-label="ampee on social media">']
    + [f"      {icon_link(name, url)}" for name, url in SOCIAL]
    + ["    </nav>"])


def organizations(page: str):
    def walk(node):
        if isinstance(node, dict):
            if node.get("@type") == "Organization":
                yield node
            for v in node.values():
                yield from walk(v)
        elif isinstance(node, list):
            for v in node:
                yield from walk(v)
    for block in re.findall(r"<script[^>]*application/ld\+json[^>]*>(.*?)</script>", page, re.S):
        yield from walk(json.loads(block))


def check() -> "list[str]":
    problems = []
    pages = 0
    for path in sorted(ROOT.rglob("*.html")):
        page = path.read_text(encoding="utf-8")
        name = path.relative_to(ROOT)
        footer = re.search(r"<footer.*?</footer>", page, re.S)
        if not footer:
            continue  # redirect pages, 404.html and the embedded savings card
        pages += 1
        for label, url in SOCIAL:
            link = rf'<a href="{re.escape(url)}" [^>]*rel="me[^>]* aria-label="ampee on {label}"[^>]*><svg [^>]*><use href="/images/social.svg#{label.lower()}"/>'
            if not re.search(link, footer.group(0)):
                problems.append(f"{name}: footer has no {label} link")
        orgs = [o for o in organizations(page) if o.get("@id") == "https://ampee.io/#org"]
        if len(orgs) != 1:
            problems.append(f"{name}: {len(orgs)} Organization entries with ampee's @id, expected 1")
        for org in orgs:
            if org.get("sameAs") != SAME_AS:
                problems.append(f"{name}: sameAs differs from tools/social.py")
    for text in ("llms.txt", "index.md"):
        body = (ROOT / text).read_text(encoding="utf-8")
        problems += [f"{text}: no {label} link" for label, url in SOCIAL if f"]({url})" not in body]
    print(f"{pages} pages with a footer checked")
    return problems


if __name__ == "__main__":
    found = check()
    print("\n".join(found) or "all name every ampee page")
    sys.exit(bool(found))
