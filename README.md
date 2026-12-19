# ampee.io — faithful static capture (migrated off Framer)
Exact self-contained mirror of ampee.io: HTML + all framerusercontent assets (images, fonts, JS runtime, videos) localized, no external framerusercontent references. Google Fonts + the founder's GTM analytics remain; the Framer tracker + edit hooks are removed.
To cut over: rename CNAME.ready -> CNAME, set the GitHub Pages DNS, enable Enforce HTTPS, then cancel Framer.

## Blog (ampee.io/blog/)
Articles are Markdown files in `content/blog/` (one file per article; see `content/blog/_example.md` for the fields).
`python3 tools/build_blog.py` (needs `pip install markdown==3.7`) writes `blog/index.html`, `blog/<slug>/index.html`,
`blog/feed.xml` (RSS) and the blog entries in `sitemap.xml` and `llms.txt`, with BlogPosting, BreadcrumbList and
(when an article has an "FAQ" section) FAQPage structured data. Commit the sources and the output together; the
"Blog build check" workflow fails a pull request whose output is out of date. Article images go in `blog/images/`.

Extra structured data for one article: put a JSON-LD object (or a list of them) in
`content/blog/<same-name-as-the-article>.schema.json`. The build adds it to that
article's `<head>` after the page's own BlogPosting and BreadcrumbList data.
