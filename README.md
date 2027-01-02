# ampee.io — faithful static capture (migrated off Framer)
Exact self-contained mirror of ampee.io: HTML + all framerusercontent assets (images, fonts, JS runtime, videos) localized, no external framerusercontent references. Google Fonts + the founder's GTM analytics remain; the Framer tracker + edit hooks are removed.
To cut over: rename CNAME.ready -> CNAME, set the GitHub Pages DNS, enable Enforce HTTPS, then cancel Framer.

## Blog (ampee.io/blog/)
Articles are Markdown files in `content/blog/` (one file per article; see `content/blog/_example.md` for the fields).
`python3 tools/build_blog.py` (needs `pip install markdown==3.7`) writes `blog/index.html`, `blog/<slug>/index.html`,
`blog/feed.xml` (RSS), `sitemap-blog.xml`, the sitemap index `sitemap.xml` and the blog entries in `llms.txt`, with BlogPosting, BreadcrumbList and
(when an article has an "FAQ" section) FAQPage structured data. Commit the sources and the output together; the
"Blog build check" workflow fails a pull request whose output is out of date. Article images go in `blog/images/`.

Extra structured data for one article: put a JSON-LD object (or a list of them) in
`content/blog/<same-name-as-the-article>.schema.json`. The build adds it to that
article's `<head>` after the page's own BlogPosting and BreadcrumbList data.

Every blog page also gets a Markdown copy at `<page>/index.md` (written by the build), linked from its `<head>` with
`rel="alternate" type="text/markdown"`, so AI agents can read the article without the page around it. The homepage
and /security/ have hand-written copies (`index.md`, `security/index.md`): update them when you change those pages.
Every page carries the site-wide Organization JSON-LD (`@id` https://ampee.io/#org, with logo and sameAs links to the
store listings and ampee's social pages); other schema nodes point at it by `@id`.

## Site ownership tags
The home page's `<head>` carries the ChatGPT Business Hub tag (`business-profile-verification`). A rebuild of
`index.html` from an older page drops it, so the "Home page check" workflow fails a pull request without it.

## Social pages
`tools/social.py` holds the one list of ampee's own pages elsewhere (YouTube, Facebook, Instagram, LinkedIn). The blog and
video builds put it in the footer (as icons from `images/social.svg`) and in `sameAs`; the homepage, /security/, /mcp/, `llms.txt` and `index.md` are edited by
hand. `python3 tools/social.py` checks that they all agree. The ampee repo keeps the same list for the api.ampee.io pages.

## Videos (ampee.io/videos/)
Google only indexes a video that is the main content of its own page, so every video has a watch page under `/videos/`,
written by `python3 tools/build_videos.py` from the list at the top of that file. Keep `VideoObject` data and players
off every other page: the homepage tiles link to the watch pages (and play in place on a click). The homepage's moving
background is an animated picture (`assets/*.avif`, with a `.jpg` still), not a `<video>`, for the same reason.
The video files are served by this site, in `videos/<slug>/video.mp4` with `captions.vtt` beside it.

## MCP server card
`.well-known/mcp/server-card.json` tells AI clients where ampee's MCP server is. It carries the same values as
`mcp/server.json`: change both together.

## Sitemaps
`sitemap.xml` (the file robots.txt and Search Console point at) is a sitemap index with one sitemap per page type:
- `sitemap-blog.xml`: every URL under /blog/. The blog build writes it; don't edit it by hand.
- `sitemap-pages.xml`: every other page. Add a line here by hand when you add a page outside /blog/, then run
  `python3 tools/build_blog.py` so the index picks up the new date.

## Guide and help paths
Guides, help, FAQ, about, pricing and policy pages live on api.ampee.io. `guides/`, `faq/`, `about/` and the other
folders of that kind hold small pages that send ampee.io visitors and AI agents to the api.ampee.io page (canonical,
meta refresh and a plain link). `python3 tools/guide_redirects.py . "slug-a slug-b"` writes them; with no slugs it
rewrites the ones already under `guides/`. Add a guide's slug when you add a guide in the ampee repo
(`backend/app/geo_content/<slug>.md`). `404.html` forwards any other path under those names.

