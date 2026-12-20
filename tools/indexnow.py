#!/usr/bin/env python3
"""Tell Bing, Yandex and the other IndexNow engines about every ampee.io page.

Bing's index feeds ChatGPT search and Copilot, so a new blog post is only found there quickly
once it is pinged. Reads the URLs from sitemap-blog.xml and sitemap-pages.xml in this repo.
The ownership key is the file d6231e129af0cd8f5b1ba9bda804c215.txt at the site root.
Run by .github/workflows/indexnow.yml after a push to main; safe to run by hand.
"""
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
HOST = "ampee.io"
KEY = "d6231e129af0cd8f5b1ba9bda804c215"


def urls():
    found = []
    for name in ("sitemap-pages.xml", "sitemap-blog.xml"):
        found += re.findall(r"<loc>([^<]+)</loc>", (ROOT / name).read_text(encoding="utf-8"))
    return sorted({u.strip() for u in found if u.strip().startswith(f"https://{HOST}/")})


def main():
    if (ROOT / f"{KEY}.txt").read_text(encoding="utf-8").strip() != KEY:
        sys.exit("IndexNow key file is missing or wrong")
    url_list = urls()
    body = {"host": HOST, "key": KEY, "keyLocation": f"https://{HOST}/{KEY}.txt", "urlList": url_list}
    req = urllib.request.Request("https://api.indexnow.org/indexnow", data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print(f"IndexNow: HTTP {r.status} for {len(url_list)} URLs")  # 200 or 202 = accepted
    except urllib.error.HTTPError as e:
        print(f"IndexNow: HTTP {e.code} {e.read()[:200]!r}")
        sys.exit(1)


if __name__ == "__main__":
    main()
