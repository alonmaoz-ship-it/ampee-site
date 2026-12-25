"""Write ampee.io stubs for guide and help paths that live on api.ampee.io.
Usage: python3 tools/guide_redirects.py [SITE_DIR] ["slug-a slug-b ..."]
With no slugs it rewrites the stubs already under guides/.
Agents (and people) sometimes resolve api.ampee.io's relative links against ampee.io
and land on a 404. Each stub answers 200, says where the page is, points its canonical
there and forwards the browser. 404.html does the same for paths that have no stub yet."""
import html, sys
from pathlib import Path
ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
API = "https://api.ampee.io"
# Guide slugs: the file names in the ampee repo, backend/app/geo_content/*.md (without .md).
GUIDES = sys.argv[2].split() if len(sys.argv) > 2 else sorted(p.name for p in (ROOT / "guides").iterdir() if p.is_dir())
STATIC = ["solar-ev-charging", "chargehq-alternative", "integrations", "faq", "savings-calculator",
          "help", "about", "pricing", "privacy", "terms"]
# Help article slugs: backend/app/kb/customer/*.md in the ampee repo (without .md).
HELP = ["app-menus-and-screens", "automations-and-charging-windows", "claude-and-chatgpt", "connecting-your-charger",
        "connecting-your-solar", "home-location-and-notifications", "how-ampee-charges", "more-than-one-car",
        "plans-trial-and-billing", "refer-a-friend", "your-account"]

def stub(path: str) -> str:
    url = API + path
    u = html.escape(url, quote=True)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>This page is on api.ampee.io</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="{u}">
<meta http-equiv="refresh" content="0; url={u}">
</head>
<body>
<main>
<h1>This page has moved</h1>
<p>It is at <a href="{u}">{html.escape(url)}</a>.</p>
</main>
<script>location.replace({url!r} + location.search + location.hash);</script>
</body>
</html>
"""

paths = ["/guides"] + [f"/guides/{s}" for s in GUIDES] + [f"/{s}" for s in STATIC] + [f"/help/{s}" for s in HELP]
for p in paths:
    out = ROOT / p.lstrip("/") / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(stub(p), encoding="utf-8")
print(len(paths), "stubs")
