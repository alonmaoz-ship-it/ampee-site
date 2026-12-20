#!/usr/bin/env python3
"""Build the ampee.io blog from Markdown.

Source:  content/blog/<slug>.md   (front matter + Markdown body)
Output:  blog/index.html, blog/<slug>/index.html, a Markdown copy of each
         (blog/index.md, blog/<slug>/index.md) for AI agents, blog/feed.xml,
         sitemap-blog.xml, the sitemap index sitemap.xml, and the blog
         entries in llms.txt. Pages outside /blog/ are listed by hand in
         sitemap-pages.xml.

Adding an article = drop one .md file in content/blog/ and run:
    python3 tools/build_blog.py

Files whose name starts with "_" (like _example.md) and files with
`draft: true` are never published.

Front matter (between two "---" lines at the top of the file):
    title:        required. The headline (also the <title>).
    description:  required. One or two sentences; meta description, card text, RSS.
    date:         required. YYYY-MM-DD, the publish date.
    updated:      optional. YYYY-MM-DD, last meaningful edit.
    slug:         optional. URL part; defaults to the file name.
    author:       optional. Defaults to "The ampee team".
    author_url:   optional. A profile link for the author (LinkedIn etc.).
    tags:         optional. Comma-separated list.
    image:        optional. Site path or URL of a social/hero image (1200x630).
    image_alt:    optional. Alt text for that image.
    draft:        optional. true = not published.

FAQ: a section headed "## FAQ" or "## Frequently asked questions" whose
questions are "### ..." headings is also emitted as FAQPage structured data.

Requires: pip install markdown==3.7
"""
from __future__ import annotations

import datetime as dt
import html
import json
import math
import re
import sys
from email.utils import format_datetime
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

import markdown

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "blog"
OUT = ROOT / "blog"
SITE = "https://ampee.io"
BLOG_URL = f"{SITE}/blog/"
DEFAULT_AUTHOR = "The ampee team"
DEFAULT_IMAGE = "/assets/IVAd1kq3HBDSqnIAhRdTppRK3o.png"
LOGO = "/images/7bgV8BuHAgKbSQZxOM3LinuaD5s_209546.png"
BLOG_TITLE = "ampee blog"
BLOG_DESCRIPTION = "Articles from ampee on charging an electric car from your own rooftop solar."
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
FAQ_HEADINGS = {"faq", "faqs", "frequently asked questions"}
IOS_APP = "https://apps.apple.com/app/id6787160832"
ANDROID_APP = "https://play.google.com/store/apps/details?id=io.ampee.app"


class BuildError(Exception):
    pass


# ---------------------------------------------------------------- parsing

def parse_front_matter(text: str, name: str) -> tuple[dict, str]:
    if not text.startswith("---"):
        raise BuildError(f"{name}: missing front matter (start the file with ---)")
    parts = text.split("\n")
    meta: dict[str, str] = {}
    end = None
    for i, line in enumerate(parts[1:], start=1):
        if line.strip() == "---":
            end = i
            break
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if ":" not in line:
            raise BuildError(f"{name}: front matter line {i + 1} has no ':' -> {line!r}")
        key, value = line.split(":", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        meta[key.strip().lower()] = value
    if end is None:
        raise BuildError(f"{name}: front matter is not closed with ---")
    return meta, "\n".join(parts[end + 1:]).strip() + "\n"


def parse_date(value: str, field: str, name: str) -> dt.date:
    try:
        return dt.date.fromisoformat(value)
    except ValueError as exc:
        raise BuildError(f"{name}: {field} must be YYYY-MM-DD, got {value!r}") from exc


def load_posts() -> list[dict]:
    posts = []
    seen: dict[str, str] = {}
    for path in sorted(SRC.glob("*.md")):
        if path.name.startswith("_"):
            continue
        meta, body = parse_front_matter(path.read_text(encoding="utf-8"), path.name)
        if meta.get("draft", "").lower() in {"true", "yes", "1"}:
            continue
        for field in ("title", "description", "date"):
            if not meta.get(field):
                raise BuildError(f"{path.name}: front matter needs '{field}'")
        slug = meta.get("slug") or path.stem
        if not SLUG_RE.match(slug):
            raise BuildError(f"{path.name}: slug {slug!r} must be lowercase words joined by hyphens")
        if slug in seen:
            raise BuildError(f"{path.name}: slug {slug!r} already used by {seen[slug]}")
        seen[slug] = path.name
        date = parse_date(meta["date"], "date", path.name)
        updated = parse_date(meta["updated"], "updated", path.name) if meta.get("updated") else None
        if updated and updated < date:
            raise BuildError(f"{path.name}: updated is earlier than date")
        md = markdown.Markdown(
            extensions=["extra", "sane_lists", "toc"],
            extension_configs={"toc": {"permalink": False}},
        )
        body_html = md.convert(strip_leading_h1(body))
        words = len(re.findall(r"\w+", body))
        extra_ld = []
        sidecar = path.with_suffix(".schema.json")
        if sidecar.exists():
            try:
                data = json.loads(sidecar.read_text(encoding="utf-8"))
            except json.JSONDecodeError as e:
                raise BuildError(f"{sidecar.name}: not valid JSON ({e})")
            extra_ld = data if isinstance(data, list) else [data]
            if not all(isinstance(d, dict) for d in extra_ld):
                raise BuildError(f"{sidecar.name}: must be a JSON object or a list of objects")
        posts.append({
            "extra_ld": extra_ld,
            "slug": slug,
            "title": meta["title"],
            "description": meta["description"],
            "date": date,
            "updated": updated,
            "author": meta.get("author") or DEFAULT_AUTHOR,
            "author_url": meta.get("author_url", ""),
            "tags": [t.strip() for t in meta.get("tags", "").split(",") if t.strip()],
            "image": meta.get("image") or DEFAULT_IMAGE,
            "image_alt": meta.get("image_alt", ""),
            "has_own_image": bool(meta.get("image")),
            "html": body_html,
            "md": strip_leading_h1(body),
            "words": words,
            "minutes": max(1, math.ceil(words / 220)),
            "faq": extract_faq(body_html),
            "url": f"{BLOG_URL}{slug}/",
        })
    posts.sort(key=lambda p: (p["date"], p["slug"]), reverse=True)
    return posts


def strip_leading_h1(body: str) -> str:
    """The template prints the title as the page's h1; drop a duplicate '# Title' line."""
    lines = body.lstrip().split("\n")
    if lines and lines[0].startswith("# "):
        return "\n".join(lines[1:]).lstrip()
    return body


def text_of(fragment: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def extract_faq(body_html: str) -> list[tuple[str, str]]:
    h2s = list(re.finditer(r"<h2[^>]*>(.*?)</h2>", body_html, re.S))
    for i, m in enumerate(h2s):
        if text_of(m.group(1)).lower().rstrip("?:") in FAQ_HEADINGS:
            end = h2s[i + 1].start() if i + 1 < len(h2s) else len(body_html)
            section = body_html[m.end():end]
            qs = list(re.finditer(r"<h3[^>]*>(.*?)</h3>", section, re.S))
            faq = []
            for j, q in enumerate(qs):
                a_end = qs[j + 1].start() if j + 1 < len(qs) else len(section)
                answer = text_of(section[q.end():a_end])
                if answer:
                    faq.append((text_of(q.group(1)), re.sub(r"\s+", " ", answer)))
            return faq
    return []


# ---------------------------------------------------------------- rendering

def esc(value: str) -> str:
    return html.escape(value, quote=True)


def abs_url(path: str) -> str:
    return path if path.startswith("http") else SITE + path


def human_date(d: dt.date) -> str:
    return f"{d.strftime('%B')} {d.day}, {d.year}"


def json_ld(data: dict) -> str:
    payload = json.dumps(data, ensure_ascii=False, indent=1).replace("</", "<\\/")
    return f'<script type="application/ld+json">{payload}</script>'


HEAD_COMMON = """\t<meta charset="utf-8">
\t<meta name="viewport" content="width=device-width, initial-scale=1">
\t<link rel="icon" href="/images/HXUj3oLt7V8n59WHMW7hyEulqE.png">
\t<link rel="apple-touch-icon" href="/images/uLYWnzUicDAM5wMpcnsn7UjL3I.png">
\t<link rel="preload" href="/assets/GrgcKwrN6d3Uz8EwcLHZxwEfC4.woff2" as="font" type="font/woff2" crossorigin>
\t<link rel="stylesheet" href="/blog/blog.css">
\t<link rel="alternate" type="application/rss+xml" title="ampee blog" href="/blog/feed.xml">
\t<meta name="robots" content="max-image-preview:large">
\t<script>
\t  window.dataLayer = window.dataLayer || [];
\t  function gtag(){window.dataLayer.push(arguments);}
\t  gtag('js', new Date());
\t  gtag('config', 'G-RW7BZF4NWE');
\t</script>
\t<script async src="https://www.googletagmanager.com/gtag/js?id=G-RW7BZF4NWE"></script>
<script>
(function(){try{
var c=document.createElement('canvas').getContext('webgl'),x=c&&c.getExtension('WEBGL_debug_renderer_info'),
g=x?c.getParameter(x.UNMASKED_RENDERER_WEBGL):'',u=navigator.userAgentData,
s=function(a){new Image().src='https://api.reddgrow.ai/t/a.gif?k=47ce6f30e5c04ecd805564dd6c877940&h='+encodeURIComponent(location.hostname)+'&p='+encodeURIComponent(location.pathname)+'&r='+encodeURIComponent(document.referrer)+'&g='+encodeURIComponent(g)+'&a='+(a||'')};
u&&u.getHighEntropyValues?u.getHighEntropyValues(['architecture']).then(function(v){s(v.architecture)},function(){s()}):s()
}catch(e){}})();
</script>"""

HEADER = """<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="/"><img src="{logo}" alt="ampee logo" width="28" height="32"><span>ampee</span></a>
    <nav class="nav" aria-label="Main">
      <a href="/#how-it-works">How it works</a>
      <a href="/#features">Features</a>
      <a href="https://api.ampee.io/savings-calculator">Savings Calculator</a>
      <a href="https://api.ampee.io/pricing">Pricing</a>
      <a href="/blog/"{blog_current}>Blog</a>
    </nav>
    <a class="btn-pill" href="/#waitlist">Start Free</a>
  </div>
</header>"""

CTA = """<section class="cta">
  <p class="eyebrow">Start free</p>
  <h2>Never waste sunshine again</h2>
  <p>Download ampee, connect your car and solar, and start turning your extra sunshine into miles today.</p>
  <div class="stores">
    <a class="store" href="https://apps.apple.com/us/app/id6787160832"><small>Download on the</small>App Store</a>
    <a class="store" href="https://play.google.com/store/apps/details?id=io.ampee.app"><small>Get it on</small>Google Play</a>
  </div>
</section>"""

FOOTER = """<footer class="site-footer">
  <div class="wrap footer-row">
    <a class="brand" href="/"><img src="{logo}" alt="ampee logo" width="24" height="28"><span>ampee.io</span></a>
    <nav class="footer-links" aria-label="Footer">
      <a href="/blog/">Blog</a>
      <a href="https://api.ampee.io/guides">Guides</a>
      <a href="https://api.ampee.io/faq">FAQ</a>
      <a href="https://api.ampee.io/about">About</a>
      <a href="https://api.ampee.io/privacy">Privacy Policy</a>
      <a href="https://api.ampee.io/terms">Terms</a>
      <a href="/security/">Security</a>
      <a href="mailto:hello@ampee.io">hello@ampee.io</a>
      <span>&copy; {year} ampee</span>
    </nav>
  </div>
</footer>"""


def page(*, title: str, description: str, canonical: str, og_type: str, image: str,
         ld: list[dict], body: str, extra_head: str = "", blog_current: bool = False,
         noindex: bool = False) -> str:
    robots = '\n\t<meta name="robots" content="noindex">' if noindex else ""
    markdown_copy = f'\n\t<link rel="alternate" type="text/markdown" href="{esc(canonical)}index.md">'
    ld = [ORGANIZATION] + ld
    return f"""<!doctype html>
<html lang="en">
<head>
{HEAD_COMMON}
\t<title>{esc(title)}</title>
\t<meta name="description" content="{esc(description)}">
\t<link rel="canonical" href="{esc(canonical)}">{markdown_copy}{robots}
\t<meta property="og:site_name" content="ampee">
\t<meta property="og:type" content="{og_type}">
\t<meta property="og:url" content="{esc(canonical)}">
\t<meta property="og:title" content="{esc(title)}">
\t<meta property="og:description" content="{esc(description)}">
\t<meta property="og:image" content="{esc(abs_url(image))}">
\t<meta name="twitter:card" content="summary_large_image">
\t<meta name="twitter:title" content="{esc(title)}">
\t<meta name="twitter:description" content="{esc(description)}">
\t<meta name="twitter:image" content="{esc(abs_url(image))}">
{extra_head}{"".join(json_ld(d) for d in ld)}
</head>
<body>
{HEADER.format(logo=LOGO, blog_current=' aria-current="page"' if blog_current else '')}
<main class="wrap">
{body}
</main>
{FOOTER.format(logo=LOGO, year=2026)}
</body>
</html>
"""


ORG_ID = f"{SITE}/#org"
ORG = {"@id": ORG_ID}

# The company behind the site, on every page, so agents can tie each page to one
# entity. Other nodes (publisher, author) point at it by @id. sameAs lists only
# ampee's own official profiles (its app store listings).
ORGANIZATION = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    "name": "ampee",
    "url": f"{SITE}/",
    "logo": {"@type": "ImageObject", "url": f"{SITE}{LOGO}"},
    "email": "hello@ampee.io",
    "sameAs": [IOS_APP, ANDROID_APP],
}


def person_or_org(post: dict) -> dict:
    if post["author"] == DEFAULT_AUTHOR:
        return dict(ORG)
    person = {"@type": "Person", "name": post["author"]}
    if post["author_url"]:
        person["url"] = post["author_url"]
    return person


def crumbs(items: list[tuple[str, str]]) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i, "name": name, "item": url}
            for i, (name, url) in enumerate(items, start=1)
        ],
    }


def meta_line(post: dict) -> str:
    bits = [f'<time datetime="{post["date"].isoformat()}">{human_date(post["date"])}</time>']
    if post["updated"]:
        bits.append(f'Updated <time datetime="{post["updated"].isoformat()}">{human_date(post["updated"])}</time>')
    bits.append(f'{post["minutes"]} min read')
    return " · ".join(bits)


def render_post(post: dict, posts: list[dict]) -> str:
    modified = post["updated"] or post["date"]
    article_ld = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "@id": post["url"] + "#article",
        "mainEntityOfPage": post["url"],
        "url": post["url"],
        "headline": post["title"],
        "description": post["description"],
        "datePublished": post["date"].isoformat(),
        "dateModified": modified.isoformat(),
        "inLanguage": "en",
        "wordCount": post["words"],
        "author": person_or_org(post),
        "publisher": dict(ORG),
        "image": abs_url(post["image"]),
        "isPartOf": {"@type": "Blog", "@id": f"{BLOG_URL}#blog", "name": BLOG_TITLE, "url": BLOG_URL},
        "about": {"@type": "MobileApplication", "@id": f"{SITE}/#app", "name": "ampee"},
    }
    if post["tags"]:
        article_ld["keywords"] = ", ".join(post["tags"])
    ld = [article_ld, crumbs([("ampee", f"{SITE}/"), ("Blog", BLOG_URL), (post["title"], post["url"])])]
    ld.extend(post["extra_ld"])
    if post["faq"]:
        ld.append({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                for q, a in post["faq"]
            ],
        })
    extra_head = (
        f'\t<meta property="article:published_time" content="{post["date"].isoformat()}">\n'
        f'\t<meta property="article:modified_time" content="{modified.isoformat()}">\n'
    )
    author = esc(post["author"])
    if post["author_url"]:
        author = f'<a href="{esc(post["author_url"])}" rel="author">{author}</a>'
    hero = ""
    if post["has_own_image"]:
        hero = (f'<img class="hero-img" src="{esc(post["image"])}" alt="{esc(post["image_alt"])}" '
                f'width="1200" height="630" loading="eager">\n')
    tags = ""
    if post["tags"]:
        tags = '<p class="tags">' + "".join(f'<span class="tag">{esc(t)}</span>' for t in post["tags"]) + "</p>\n"
    others = [p for p in posts if p["slug"] != post["slug"]][:3]
    more = ""
    if others:
        more = '<section class="more"><h2>More from the blog</h2>\n' + "\n".join(card(p) for p in others) + "\n</section>\n"
    body = f"""<nav class="crumbs" aria-label="Breadcrumb"><a href="/">ampee</a> <span>›</span> <a href="/blog/">Blog</a></nav>
<article class="post">
<header class="post-head">
{tags}<h1>{esc(post["title"])}</h1>
<p class="lede">{esc(post["description"])}</p>
<p class="byline">By {author} · {meta_line(post)}</p>
</header>
{hero}<div class="prose">
{post["html"]}
</div>
</article>
{CTA}
{more}"""
    return page(title=f'{post["title"]} | ampee blog', description=post["description"],
                canonical=post["url"], og_type="article", image=post["image"], ld=ld,
                body=body, extra_head=extra_head)


def card(post: dict, level: int = 3) -> str:
    """level: the title's heading level, one below the heading the cards sit under."""
    return f"""<a class="card" href="/blog/{post["slug"]}/">
  <p class="card-meta"><time datetime="{post["date"].isoformat()}">{human_date(post["date"])}</time> · {post["minutes"]} min read</p>
  <h{level}>{esc(post["title"])}</h{level}>
  <p>{esc(post["description"])}</p>
</a>"""


def render_index(posts: list[dict]) -> str:
    blog_ld = {
        "@context": "https://schema.org",
        "@type": "Blog",
        "@id": f"{BLOG_URL}#blog",
        "url": BLOG_URL,
        "name": BLOG_TITLE,
        "description": BLOG_DESCRIPTION,
        "inLanguage": "en",
        "publisher": ORG,
        "blogPost": [
            {"@type": "BlogPosting", "@id": p["url"] + "#article", "headline": p["title"],
             "url": p["url"], "datePublished": p["date"].isoformat(),
             "dateModified": (p["updated"] or p["date"]).isoformat()}
            for p in posts
        ],
    }
    ld = [blog_ld, crumbs([("ampee", f"{SITE}/"), ("Blog", BLOG_URL)])]
    if posts:
        # The cards sit right under the page's h1, so their titles are h2s.
        listing = '<div class="cards">\n' + "\n".join(card(p, level=2) for p in posts) + "\n</div>"
    else:
        listing = '<p class="empty">The first articles are on their way.</p>'
    body = f"""<section class="blog-head">
<p class="eyebrow">Blog</p>
<h1>Charging your EV from your own solar</h1>
<p class="lede">{esc(BLOG_DESCRIPTION)} For setup help by country, inverter and car, see the <a href="https://api.ampee.io/guides">guides</a>.</p>
</section>
{listing}
{CTA}"""
    return page(title="ampee blog: charging your EV from your own solar", description=BLOG_DESCRIPTION,
                canonical=BLOG_URL, og_type="website", image=DEFAULT_IMAGE, ld=ld, body=body,
                blog_current=True, noindex=not posts)


def render_feed(posts: list[dict]) -> str:
    items = []
    for p in posts[:30]:
        when = dt.datetime.combine(p["date"], dt.time(12, 0), tzinfo=dt.timezone.utc)
        items.append(f"""  <item>
    <title>{xml_escape(p["title"])}</title>
    <link>{p["url"]}</link>
    <guid isPermaLink="true">{p["url"]}</guid>
    <pubDate>{format_datetime(when)}</pubDate>
    <description>{xml_escape(p["description"])}</description>
    <content:encoded><![CDATA[{p["html"].replace("]]>", "]]]]><![CDATA[>")}]]></content:encoded>
  </item>""")
    latest = posts[0]["updated"] or posts[0]["date"] if posts else dt.date(2026, 12, 17)
    built = format_datetime(dt.datetime.combine(latest, dt.time(12, 0), tzinfo=dt.timezone.utc))
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
  <title>{BLOG_TITLE}</title>
  <link>{BLOG_URL}</link>
  <description>{xml_escape(BLOG_DESCRIPTION)}</description>
  <language>en</language>
  <lastBuildDate>{built}</lastBuildDate>
  <atom:link href="{BLOG_URL}feed.xml" rel="self" type="application/rss+xml"/>
{chr(10).join(items)}
</channel>
</rss>
"""


# ---------------------------------------------------------------- Markdown copies
# Each page also exists as Markdown at <page>/index.md, linked from the page's
# <head> with rel="alternate" type="text/markdown", so an AI agent can read the
# article without the page around it. (GitHub Pages can't answer an
# "Accept: text/markdown" request with it, so the link is how agents find it.)

def render_post_md(post: dict) -> str:
    dates = f'Published {post["date"].isoformat()}'
    if post["updated"]:
        dates += f', updated {post["updated"].isoformat()}'
    lines = [f'# {post["title"]}', "", post["description"], "",
             f'By {post["author"]}. {dates}.', f'Source: {post["url"]}', "",
             post["md"].rstrip(), ""]
    return "\n".join(lines)


def render_index_md(posts: list[dict]) -> str:
    lines = [f"# {BLOG_TITLE}", "", BLOG_DESCRIPTION, "", f"Source: {BLOG_URL}", ""]
    lines += [f'- [{p["title"]}]({p["url"]}) ({p["date"].isoformat()}): {p["description"]}' for p in posts]
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- site files

SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
# sitemap.xml is a sitemap index (robots.txt points at it). It lists one
# sitemap per page type: sitemap-pages.xml (every page outside /blog/, kept
# by hand) and sitemap-blog.xml (every /blog/ URL, written by this script).
SITEMAP_FILES = ("sitemap-pages.xml", "sitemap-blog.xml")


def urlset(entries: list[str]) -> str:
    body = "\n".join(entries)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            f'<urlset xmlns="{SITEMAP_NS}">\n'
            f"{body}\n</urlset>\n")


def update_sitemap(posts: list[dict]) -> None:
    blog = []
    if posts:
        newest = max((p["updated"] or p["date"]) for p in posts)
        blog.append(f"<url><loc>{BLOG_URL}</loc><lastmod>{newest.isoformat()}</lastmod></url>")
        for p in posts:
            blog.append(f'<url><loc>{p["url"]}</loc><lastmod>{(p["updated"] or p["date"]).isoformat()}</lastmod></url>')
    (ROOT / "sitemap-blog.xml").write_text(urlset(blog), encoding="utf-8")

    # Pages that are not on the blog must not slip into the blog sitemap, and
    # blog URLs must not be listed in the pages sitemap.
    pages = (ROOT / "sitemap-pages.xml").read_text(encoding="utf-8")
    stray = [u for u in re.findall(r"<loc>(.*?)</loc>", pages) if u.startswith(BLOG_URL)]
    if stray:
        raise BuildError("sitemap-pages.xml lists blog URLs (they belong in sitemap-blog.xml): "
                         + ", ".join(stray))

    entries = []
    for name in SITEMAP_FILES:
        text = (ROOT / name).read_text(encoding="utf-8")
        dates = re.findall(r"<lastmod>(\d{4}-\d{2}-\d{2})</lastmod>", text)
        lastmod = f"<lastmod>{max(dates)}</lastmod>" if dates else ""
        entries.append(f"<sitemap><loc>{SITE}/{name}</loc>{lastmod}</sitemap>")
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<sitemapindex xmlns="{SITEMAP_NS}">\n'
        + "\n".join(entries) + "\n</sitemapindex>\n", encoding="utf-8")


def update_llms(posts: list[dict]) -> None:
    path = ROOT / "llms.txt"
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"\n## Blog\n.*?(?=\n## |\Z)", "\n", text, flags=re.S)
    text = re.sub(r"\n{3,}", "\n\n", text)
    if posts:
        lines = ["## Blog", f"- [ampee blog]({BLOG_URL}): all articles"]
        lines += [f'- [{p["title"]}]({p["url"]}): {p["description"]}' for p in posts]
        section = "\n".join(lines) + "\n"
        if "\n## Apps" in text:
            text = text.replace("\n## Apps", "\n" + section + "\n## Apps", 1)
        else:
            text = text.rstrip("\n") + "\n\n" + section
    path.write_text(text, encoding="utf-8")


def write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def main() -> int:
    try:
        posts = load_posts()
    except BuildError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    # Remove pages of articles that were deleted, renamed or set back to draft.
    live = {p["slug"] for p in posts}
    for old in [*OUT.glob("*/index.html"), *OUT.glob("*/index.md")]:
        if old.parent.name not in live:
            old.unlink()
            if not any(old.parent.iterdir()):
                old.parent.rmdir()
    for p in posts:
        write(OUT / p["slug"] / "index.html", render_post(p, posts))
        write(OUT / p["slug"] / "index.md", render_post_md(p))
    write(OUT / "index.html", render_index(posts))
    write(OUT / "index.md", render_index_md(posts))
    write(OUT / "feed.xml", render_feed(posts))
    try:
        update_sitemap(posts)
    except BuildError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    update_llms(posts)
    print(f"built {len(posts)} article(s): " + (", ".join(p["slug"] for p in posts) or "none"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
