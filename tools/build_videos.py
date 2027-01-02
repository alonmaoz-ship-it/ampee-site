#!/usr/bin/env python3
"""Build ampee.io/videos/: one watch page per video, plus a list page.

Google only indexes a video that is the main content of its own page (a "watch page").
So each video gets a page with one player at the top and its VideoObject data, and no
other page (the homepage included) carries VideoObject data or a <video>/<iframe> player
in its HTML.

Adding a video = add an entry to VIDEOS, put a 16:9 poster in images/, and run:
    python3 tools/build_videos.py && python3 tools/build_blog.py
(the second command refreshes the date in the sitemap index). Commit the output.
Standard library only.
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

from social import FOOTER_SOCIAL, SAME_AS

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "videos"
SITE = "https://ampee.io"
LIST_TITLE = "ampee videos"
LIST_DESC = "Short videos on charging an electric car from your own rooftop solar with ampee: an intro, an app tour, one real sunny day, setting up a local solar bridge, and moving over from ChargeHQ."
UPDATED = "2027-01-01"
LIST_BODY = [
    "ampee is an iPhone and Android app that matches your car's charge rate to the solar your home isn't using. It works with a Tesla directly, or with any EV on a charger that supports OCPP, and it doesn't need a home battery.",
    'New to ampee? Read <a href="/blog/getting-started-with-ampee/">getting started</a>, browse the <a href="https://api.ampee.io/help">help articles</a>, or <a href="https://api.ampee.io/integrations">check that your solar, car and charger are supported</a>.',
]

# date = the day this version of the video went up (Pacific time). body = paragraphs of HTML.
# Each video is served from its own folder: videos/<slug>/video.mp4 and captions.vtt.
VIDEOS = [
    {
        "slug": "charge-your-ev-with-your-own-sunshine",
        "title": "ampee: charge your EV with your own sunshine",
        "description": "A 25-second intro to ampee, the solar EV charging app: your car charges on spare solar with a Tesla or any OCPP charger, with no schedules to babysit.",
        "poster": "/images/video-promo-poster.jpg", "size": (1280, 720),
        "alt": "The ampee app beside the words Your car follows the sun",
        "date": "2027-01-01", "duration": "PT25S", "length": "0:25",
        "body": [
            "ampee watches your home's live solar production and use, and sets your car's charge rate to the solar you have to spare. It works with a Tesla directly, or with any EV on a charger that supports OCPP.",
            "About every 30 seconds ampee works out how much solar your home isn't using. When there is more, the car charges faster. When a cloud passes or the house needs power, it slows down, and with no spare solar it pauses. Once set up it does this automatically, with no dashboard to manage.",
            "You don't need a home battery. The live dashboard, charging history and stats are free, and solar charge control has a 30-day free trial that needs no card.",
            "The app screens in the video show example data.",
            'Next: <a href="/videos/ampee-app-tour/">take the 80-second app tour</a>, or <a href="https://api.ampee.io/savings-calculator">estimate your savings</a>.',
        ],
    },
    {
        "slug": "ampee-app-tour",
        "title": "ampee app tour: Live, Automations, Stats and Settings in 80 seconds",
        "description": "A quick tour of the ampee app with real app screens and example data: the Live tab, commands, automations, charging history and settings.",
        "poster": "/images/video-app-tour-poster.jpg", "size": (1280, 720),
        "alt": "A house with rooftop solar and an electric car, titled A quick tour of the ampee app",
        "date": "2027-01-01", "duration": "PT1M20S", "length": "1:20",
        "body": [
            "The tour goes through the Live tab, where you see where your power is going, then commands, automations, your charging history and the settings. The screens are the real app with example data. You don't need any of the commands for solar charging: once set up it runs automatically, with no dashboard to manage.",
            "The Live dashboard, your charging history and the Stats tab are free. Automatic solar charge control has a 30-day free trial.",
            'Next: <a href="/blog/getting-started-with-ampee/">getting started with ampee</a>, or <a href="https://api.ampee.io/pricing">see the pricing</a>.',
        ],
    },
    {
        "slug": "one-real-day-of-solar-ev-charging",
        "title": "Charging an EV on surplus solar: one real day, minute by minute",
        "description": "One real day of solar EV charging at an ampee home, recorded in 4-minute readings: the home battery fills first, then ampee sets the car's charge rate to the spare solar.",
        "poster": "/images/video-sunny-day-poster.jpg", "size": (1280, 720),
        "alt": "A house with rooftop solar and an electric car, titled One sunny day, charging on solar",
        "date": "2027-01-01", "duration": "PT1M51S", "length": "1:51",
        "body": [
            "A real day of solar EV charging at our home, recorded by ampee on 18 July 2026 in 4-minute readings.",
            "The home battery fills first, then the car takes the spare solar: about 7 kW at midday, turned down when the house needs more. That day, 43 of the 68 kWh of solar went into the car (whole home, estimated from the readings). Once set up, ampee does this automatically, with no dashboard to manage.",
            'Next: <a href="/blog/how-ampee-solar-charge-control-works/">how ampee\'s solar charge control works</a>.',
        ],
    },
    {
        "slug": "set-up-ampee-with-a-local-solar-bridge",
        "title": "Set up ampee with a local solar bridge: Fronius, Raspberry Pi and Tesla",
        "description": "Connect a Fronius inverter to ampee with one command on a Raspberry Pi or spare computer, then add your car and ampee's virtual key.",
        "poster": "/images/video-setup-poster.jpg", "size": (960, 540),
        "alt": "A house with rooftop solar and an electric car, titled Set up ampee with a local solar bridge",
        "date": "2027-01-01", "duration": "PT1M44S", "length": "1:44",
        "body": [
            "A local bridge reads your inverter on your home network, with no cloud key. This walkthrough sets one up for a Fronius inverter, then connects a Tesla.",
            "Turn on Solar API in the inverter's own settings first. In ampee, open Bring your own meter, pick Fronius inverter, and run the command it gives you on a Raspberry Pi or another computer that stays on.",
            "The app screens show example data, and the address and code in the terminal are placeholders. Enphase, SolarEdge, Sungrow and other systems are also supported. SolarEdge uses a local bridge that ampee support sets up with you.",
            'Next: <a href="https://api.ampee.io/integrations">check that your solar, car and charger are supported</a>.',
        ],
    },
    {
        "slug": "move-from-chargehq-to-ampee",
        "title": "ChargeHQ closed: how to move your solar EV charging to ampee",
        "description": "ChargeHQ closed on 7 September 2026. How ChargeHQ worked, how ampee compares, and the four steps to move your solar EV charging to ampee, including repointing a ChargeHQ push feed.",
        "poster": "/images/video-chargehq-poster.jpg", "size": (960, 540),
        "alt": "A house with rooftop solar and an electric car, titled ChargeHQ closed",
        "date": "2027-01-01", "duration": "PT2M7S", "length": "2:07",
        "body": [
            "ChargeHQ closed on 7 September 2026. This two-minute walkthrough covers what ChargeHQ did, how ampee compares, and the four steps to switch.",
            "The four steps take about 10 minutes:",
            "1. Remove ChargeHQ's old access from your car and energy accounts. For a Tesla, that is its key on the car's Locks screen.<br>2. Install ampee from the App Store or Google Play, and connect your car.<br>3. Reconnect your inverter, or point your existing push feed at ampee.<br>4. Set your target and let the sun take over.",
            "If you already push your solar data to ChargeHQ, you can point the same feed at ampee, with no new hardware. A Tesla connects directly. Other EVs need a charger that supports OCPP. Once set up, charging runs automatically, with no dashboard to manage.",
            'Next: <a href="https://api.ampee.io/chargehq-alternative">the full ChargeHQ guide</a>.',
        ],
    },
]


def url(v: dict) -> str:
    return f"{SITE}/videos/{v['slug']}/"


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def ld(node: dict) -> str:
    return ('<script type="application/ld+json">'
            + json.dumps({"@context": "https://schema.org", **node}, ensure_ascii=False).replace("</", "<\\/")
            + "</script>")


def crumbs(*items: tuple[str, str]) -> dict:
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i, "name": n, "item": u} for i, (n, u) in enumerate(items, 1)]}


ORG = {
    "@type": "Organization", "@id": f"{SITE}/#org", "name": "ampee",
    "legalName": "Ampee LLC", "url": f"{SITE}/",
    "logo": {"@type": "ImageObject", "url": f"{SITE}/images/7bgV8BuHAgKbSQZxOM3LinuaD5s_209546.png"},
    "email": "hello@ampee.io",
    "sameAs": SAME_AS,
}

VERR = '<script>{const b=document.querySelector(".player"),v=b.querySelector("video"),f=()=>{if(!b.contains(v))return;const a=document.createElement("a"),i=document.createElement("img"),s=document.createElement("span");a.href="video.mp4?v=2";a.setAttribute("aria-label","Play the video");i.src=v.poster;i.alt="";a.append(i,s);b.replaceChildren(a)};v.addEventListener("error",f);v.querySelector("source").addEventListener("error",f);if(v.networkState===3)f()}</script>'

STYLE = """<style>
.watch { max-width: 960px; margin: 0 auto; padding: 24px 0; }
.watch h1 { font-size: clamp(28px, 4vw, 40px); line-height: 1.12; letter-spacing: -0.03em; font-weight: 800; margin: 24px 0 8px; }
.watch .byline { margin: 10px 0 24px; }
.watch .prose { max-width: 720px; }
.watch .prose p + p { margin-top: 1em; }
.player { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: 18px; overflow: hidden; background: #000; border: 1px solid var(--border); }
.player video { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.player a { position: absolute; inset: 0; display: block; }
.player a img { width: 100%; height: 100%; object-fit: cover; }
.player a span { position: absolute; left: 50%; top: 50%; width: 74px; height: 74px; margin: -37px; border-radius: 50%; background: #ffc52e; }
.player a span::after { content: ""; position: absolute; left: 29px; top: 23px; border: solid transparent; border-width: 14px 0 14px 23px; border-left-color: #0d1f17; }
.vcard { padding: 0; overflow: hidden; }
.vcard img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; }
.vcard .vtext { padding: 16px 20px 20px; }
</style>"""


def page(title: str, desc: str, canonical: str, image: str, head: str, main: str, og_type: str = "website") -> str:
    t, d = esc(title), esc(desc)
    return f"""<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<link rel="icon" href="/images/HXUj3oLt7V8n59WHMW7hyEulqE.png">
	<link rel="apple-touch-icon" href="/images/uLYWnzUicDAM5wMpcnsn7UjL3I.png">
	<link rel="preload" href="/assets/GrgcKwrN6d3Uz8EwcLHZxwEfC4.woff2" as="font" type="font/woff2" crossorigin>
	<link rel="stylesheet" href="/blog/blog.css">
	<meta name="robots" content="max-image-preview:large, max-video-preview:-1">
	<script>
	  window.dataLayer = window.dataLayer || [];
	  function gtag(){{window.dataLayer.push(arguments);}}
	  gtag('js', new Date());
	  gtag('config', 'G-RW7BZF4NWE');
	</script>
	<script async src="https://www.googletagmanager.com/gtag/js?id=G-RW7BZF4NWE"></script>
	<title>{t}</title>
	<meta name="description" content="{d}">
	<link rel="canonical" href="{canonical}">
	<link rel="alternate" type="text/markdown" href="{canonical}index.md">
	<meta property="og:site_name" content="ampee">
	<meta property="og:type" content="{og_type}">
	<meta property="og:url" content="{canonical}">
	<meta property="og:title" content="{t}">
	<meta property="og:description" content="{d}">
	<meta property="og:image" content="{SITE}{image}">
	<meta name="twitter:card" content="summary_large_image">
	<meta name="twitter:title" content="{t}">
	<meta name="twitter:description" content="{d}">
	<meta name="twitter:image" content="{SITE}{image}">
{head}
{STYLE}
</head>
<body>
<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="/"><img src="/images/7bgV8BuHAgKbSQZxOM3LinuaD5s_209546.png" alt="ampee logo" width="28" height="32"><span>ampee</span></a>
    <nav class="nav" aria-label="Main">
      <a href="/#how-it-works">How it works</a>
      <a href="/#features">Features</a>
      <a href="/#calculator">Savings Calculator</a>
      <a href="https://api.ampee.io/pricing">Pricing</a>
      <a href="/blog/">Blog</a>
    </nav>
    <a class="btn-pill" href="/#waitlist">Start Free</a>
  </div>
</header>
<main class="wrap">
{main}
</main>
<footer class="site-footer">
  <div class="wrap footer-row">
    <a class="brand" href="/"><img src="/images/7bgV8BuHAgKbSQZxOM3LinuaD5s_209546.png" alt="ampee logo" width="24" height="28"><span>ampee.io</span></a>
    <nav class="footer-links" aria-label="Footer">
      <a href="/blog/">Blog</a>
      <a href="/videos/">Videos</a>
      <a href="https://api.ampee.io/guides">Guides</a>
      <a href="https://api.ampee.io/faq">FAQ</a>
      <a href="https://api.ampee.io/help">Help</a>
      <a href="https://api.ampee.io/about">About</a>
      <a href="https://api.ampee.io/privacy">Privacy Policy</a>
      <a href="https://api.ampee.io/terms">Terms</a>
      <a href="/security/">Security</a>
      <a href="mailto:hello@ampee.io">hello@ampee.io</a>
      <span>&copy; 2026 ampee</span>
    </nav>
{FOOTER_SOCIAL}
  </div>
</footer>
</body>
</html>
"""


def card(v: dict, text: str = "") -> str:
    w, h = v["size"]
    return (f'<a class="card vcard" href="/videos/{v["slug"]}/"><img src="{v["poster"]}" alt="{esc(v["alt"])}" loading="lazy" '
            f'width="{w}" height="{h}"><div class="vtext"><p class="card-meta">{v["length"]}</p>'
            f'<h2>{esc(v["title"])}</h2>' + (f"<p>{esc(text)}</p>" if text else "") + "</div></a>")


def watch_page(v: dict) -> str:
    video = {
        "@type": "VideoObject", "@id": f"{url(v)}#video", "name": v["title"], "description": v["description"],
        "thumbnailUrl": [f"{SITE}{v['poster']}"], "uploadDate": f"{v['date']}T00:00:00-08:00",
        "datePublished": v["date"], "dateModified": max(UPDATED, v["date"]),
        "duration": v["duration"], "contentUrl": f"{url(v)}video.mp4",
        "url": url(v), "mainEntityOfPage": url(v), "inLanguage": "en", "isFamilyFriendly": True,
        "publisher": {"@id": f"{SITE}/#org"},
    }
    head = "\n".join([ld(ORG), ld(video),
                      ld(crumbs(("ampee", f"{SITE}/"), ("Videos", f"{SITE}/videos/"), (v["title"], url(v))))])
    body = "\n".join(f"<p>{p}</p>" for p in v["body"])
    others = "\n".join(card(o) for o in VIDEOS if o is not v)
    main = f"""<article class="watch">
<div class="player"><video controls playsinline preload="metadata" poster="{v['poster']}" title="{esc(v['title'])}"><source src="video.mp4?v=2" type="video/mp4"><track kind="captions" srclang="en" label="English" src="captions.vtt"></video></div>
{VERR}
<h1>{esc(v['title'])}</h1>
<p class="byline"><a href="/videos/">ampee videos</a> &middot; {v['length']}</p>
<div class="prose">
{body}
</div>
</article>
<section class="more">
<h2>More videos</h2>
{others}
</section>"""
    return page(v["title"], v["description"], url(v), v["poster"], head, main, "video.other")


def to_md(fragment: str) -> str:
    fragment = fragment.replace("<br>", "\n")
    text = re.sub(r'<a href="(/[^"]*)">(.*?)</a>', rf"[\2]({SITE}\1)", fragment)
    text = re.sub(r'<a href="([^"]*)">(.*?)</a>', r"[\2](\1)", text)
    return html.unescape(text)


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def main() -> None:
    for v in VIDEOS:
        write(OUT / v["slug"] / "index.html", watch_page(v))
        write(OUT / v["slug"] / "index.md",
              f"# {v['title']}\n\n{v['description']}\n\nWatch: {url(v)} ({v['length']})\n\n"
              + "\n\n".join(to_md(p) for p in v["body"]) + "\n")

    collection = {
        "@type": "CollectionPage", "@id": f"{SITE}/videos/#webpage", "url": f"{SITE}/videos/", "name": LIST_TITLE,
        "description": LIST_DESC, "inLanguage": "en", "isPartOf": {"@id": f"{SITE}/#site"},
        "publisher": {"@id": f"{SITE}/#org"},
        "datePublished": min(v["date"] for v in VIDEOS), "dateModified": max(UPDATED, *(v["date"] for v in VIDEOS)),
    }
    head = "\n".join([ld(ORG), ld(collection), ld(crumbs(("ampee", f"{SITE}/"), ("Videos", f"{SITE}/videos/")))])
    listing = ('<header class="blog-head"><h1>ampee videos</h1><p class="lede">Short videos on charging your car '
               'from your own rooftop solar.</p></header>\n<section class="cards">\n'
               + "\n".join(card(v, v["description"]) for v in VIDEOS) + "\n</section>\n"
               + '<div class="watch"><div class="prose">\n' + "\n".join(f"<p>{p}</p>" for p in LIST_BODY) + "\n</div></div>")
    write(OUT / "index.html", page(LIST_TITLE, LIST_DESC, f"{SITE}/videos/", VIDEOS[0]["poster"], head, listing))
    write(OUT / "index.md", f"# {LIST_TITLE}\n\n{LIST_DESC}\n\n"
          + "\n".join(f"- [{v['title']}]({url(v)}) ({v['length']}): {v['description']}" for v in VIDEOS)
          + "\n\n" + "\n\n".join(to_md(p) for p in LIST_BODY) + "\n")

    # The video lines of sitemap-pages.xml (the other lines are kept by hand).
    path = ROOT / "sitemap-pages.xml"
    kept = [ln for ln in path.read_text(encoding="utf-8").splitlines() if f"<loc>{SITE}/videos/" not in ln]
    lines = [f"<url><loc>{SITE}/videos/</loc><lastmod>{UPDATED}</lastmod></url>"]
    lines += [f"<url><loc>{url(v)}</loc><lastmod>{max(UPDATED, v['date'])}</lastmod></url>" for v in VIDEOS]
    end = kept.index("</urlset>")
    write(path, "\n".join(kept[:end] + lines + kept[end:]) + "\n")
    print(f"Built {len(VIDEOS)} watch pages")


if __name__ == "__main__":
    main()
