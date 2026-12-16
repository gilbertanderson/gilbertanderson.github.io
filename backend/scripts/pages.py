"""Static case-study pages and the sitemap, rendered from the validated content.

Each project with a case study gets frontend/public/work/<slug>/index.html: plain HTML with its own
title, description, Open Graph tags and JSON-LD, so search engines and link previews read it without
running any JavaScript. The pages share the portfolio's fonts and colors and follow its light or dark
choice.
"""

import json
import re
from datetime import datetime, timezone
from html import escape
from zoneinfo import ZoneInfo

from app.schemas import Project, SiteContent, featured_projects

E = lambda s: escape(str(s), quote=True)

STYLE = """
:root{--bg:#FAFAF7;--panel:#fff;--fg:#111214;--mut:#5A5B55;--line:#DBDAD3;--acc:#0B63CE;--chip:#EFEEE9;color-scheme:light}
html[data-mui-color-scheme=dark]{--bg:#101113;--panel:#1A1B1E;--fg:#ECECEA;--mut:#A9A9A3;--line:#2B2D31;--acc:#6CB2FF;--chip:#1F2024;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:18px/1.65 Inter,system-ui,sans-serif}
a{color:var(--acc)}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.skip{position:absolute;left:8px;top:-48px;background:var(--panel);padding:0 16px;min-height:44px;display:inline-flex;align-items:center;font-weight:600;color:var(--fg);border:1px solid var(--line);border-radius:4px}.skip:focus{top:8px}
header,main,footer{max-width:820px;margin:0 auto;padding:0 20px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding-top:22px;padding-bottom:22px}
header .home{font:700 18px "Space Grotesk",sans-serif;color:var(--fg);text-decoration:none}
header nav{display:flex;align-items:center;gap:4px;font-weight:500;font-size:15px}
header .home,header nav a{min-height:44px;display:inline-flex;align-items:center}
header nav a{color:var(--fg);text-decoration:none;padding:0 10px;border-radius:4px}
header nav a:hover{background:var(--chip)}
.theme{width:44px;height:44px;margin-left:4px;display:inline-grid;place-items:center;border:1px solid var(--line);border-radius:50%;background:none;color:var(--fg);cursor:pointer}
.theme:hover{background:var(--chip)}.theme svg{width:18px;height:18px}
.theme .sun,html[data-mui-color-scheme=dark] .theme .moon{display:none}html[data-mui-color-scheme=dark] .theme .sun{display:block}
.kicker{font:500 13px "IBM Plex Mono",monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--acc);margin:28px 0 10px;display:flex;align-items:center;gap:8px}
.kicker:before{content:"";width:24px;height:1.5px;background:var(--acc)}
h1{font:600 clamp(40px,7vw,72px)/1 "Space Grotesk",sans-serif;letter-spacing:-.035em;margin:0 0 18px;text-wrap:balance}
.lede{font:500 clamp(20px,2.4vw,24px)/1.45 "Space Grotesk",sans-serif;letter-spacing:-.01em;color:var(--fg);margin:0 0 26px;text-wrap:pretty}
.ctas{display:flex;flex-wrap:wrap;gap:12px 22px;align-items:center;margin-bottom:34px}
.btn{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:4px;background:var(--fg);color:var(--bg);font-weight:600;font-size:16px;text-decoration:none}
@media (hover:hover){.btn:hover{background:var(--acc);color:#fff}html[data-mui-color-scheme=dark] .btn:hover{color:#0E1020}}
.ctas a:not(.btn){font-weight:600;font-size:16px;min-height:44px;display:inline-flex;align-items:center}
figure{margin:0 0 34px}
figure img{width:100%;height:auto;display:block;border-radius:12px;border:1px solid var(--line);aspect-ratio:16/10;object-fit:cover;background:var(--chip)}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;list-style:none;margin:0 0 18px;padding:0}
.facts li{background:var(--panel);border:1px solid var(--line);border-top:3px solid var(--acc);border-radius:12px;padding:16px 18px}
.facts strong{display:block;font:600 34px/1.1 "Space Grotesk",sans-serif;letter-spacing:-.02em;margin-bottom:4px}
.facts span{font-size:15px;color:var(--mut);line-height:1.45;display:block}
h2{font:600 clamp(1.9rem,3.6vw,2.75rem)/1.06 "Space Grotesk",sans-serif;letter-spacing:-.03em;margin:46px 0 12px}
p,li,h1,h2,.lede,.facts span,.next b{overflow-wrap:anywhere}
p{margin:0 0 16px}
ul.points{padding-left:22px;margin:0 0 16px}ul.points li{margin-bottom:8px}
.stack{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0}
.stack li{font:500 14px "IBM Plex Mono",monospace;background:var(--chip);border:1px solid var(--line);border-radius:4px;padding:5px 12px}
.next{margin:56px 0 0;padding:26px 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
.next a{text-decoration:none;color:var(--fg)}
.next small{display:block;font:500 13px "IBM Plex Mono",monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);margin-bottom:4px}
.next b{font:600 24px "Space Grotesk",sans-serif;letter-spacing:-.02em}
.next a:hover b{color:var(--acc)}
footer{padding-top:24px;padding-bottom:40px;font-size:14px;color:var(--mut)}
@media (prefers-reduced-motion:no-preference){main>*{animation:rise .7s cubic-bezier(.2,.8,.2,1) both}main>*:nth-child(2){animation-delay:.06s}main>*:nth-child(3){animation-delay:.12s}main>*:nth-child(4){animation-delay:.18s}@keyframes rise{from{opacity:0;transform:translateY(16px)}}}
"""

# The same switch as the home page: flips the scheme and keeps the choice under the site's storage key.
TOGGLE_SCRIPT = """(function(){var b=document.querySelector('.theme');if(!b)return;var h=document.documentElement;function label(){b.setAttribute('aria-label',h.getAttribute('data-mui-color-scheme')==='dark'?'Switch to light mode':'Switch to dark mode')}label();b.addEventListener('click',function(){var d=h.getAttribute('data-mui-color-scheme')==='dark'?'light':'dark';h.setAttribute('data-mui-color-scheme',d);try{localStorage.setItem('ga-color-mode',d)}catch(e){}label()})})();"""

THEME_TOGGLE = (
    '<button class="theme" type="button" aria-label="Switch color mode">'
    '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>'
    '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
    "</button>"
)

THEME_SCRIPT = """(function(){try{var s=localStorage.getItem('ga-color-mode');var l=window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches;document.documentElement.setAttribute('data-mui-color-scheme',s==='dark'||(s!=='light'&&!l)?'dark':'light')}catch(e){}})();"""


def _updated_label(updated) -> str:
    """"Dec 16, 2026" in Gilbert's time zone (US Eastern), matching the home page's Featured work."""
    if isinstance(updated, datetime):
        u = updated if updated.tzinfo else updated.replace(tzinfo=timezone.utc)
        updated = u.astimezone(ZoneInfo("America/New_York")).date()
    return f"{updated:%b} {updated.day}, {updated.year}"


def _paragraphs(body: str) -> str:
    return "".join(f"<p>{E(p.strip())}</p>" for p in body.split("\n\n") if p.strip())


def _abs(base: str, path: str | None) -> str | None:
    if not path:
        return None
    return path if path.startswith("http") else base + path


def render_case_study(content: SiteContent, project: Project, next_project: Project | None) -> str:
    site, cs = content.site, project.case_study
    assert cs and project.slug
    base = str(site.url).rstrip("/")
    url = f"{base}/work/{project.slug}/"
    description = project.summary or cs.lede
    image = _abs(base, project.image)
    title = f"{project.title}: case study | {site.name}"

    ctas = []
    for i, d in enumerate(project.demos):
        cls = ' class="btn"' if i == 0 else ""
        ctas.append(f'<a{cls} href="{E(d.url)}">{E(d.label)}</a>')
    if project.url:
        ctas.append(f'<a href="{E(project.url)}">{E(project.link_label)} ↗</a>')
    if project.article_url:
        ctas.append(f'<a href="{E(project.article_url)}">Read the write-up ↗</a>')

    sections = "".join(
        f"<section><h2>{E(s.heading)}</h2>{_paragraphs(s.body)}"
        + (f'<ul class="points">{"".join(f"<li>{E(b)}</li>" for b in s.bullets)}</ul>' if s.bullets else "")
        + "</section>"
        for s in cs.sections
    )
    facts = (
        '<ul class="facts" aria-label="Key facts">' + "".join(f"<li><strong>{E(f.value)}</strong><span>{E(f.label)}</span></li>" for f in cs.facts) + "</ul>"
        if cs.facts
        else ""
    )
    stack = (
        '<section><h2>Built with</h2><ul class="stack">' + "".join(f"<li>{E(t)}</li>" for t in cs.stack) + "</ul></section>"
        if cs.stack
        else ""
    )
    nxt = (
        f'<nav class="next" aria-label="More work"><a href="/#work"><small>Back to</small><b>All projects</b></a>'
        f'<a href="/work/{E(next_project.slug)}/" style="text-align:right"><small>Next case study</small><b>{E(next_project.title)} →</b></a></nav>'
        if next_project
        else '<nav class="next" aria-label="More work"><a href="/#work"><small>Back to</small><b>All projects</b></a></nav>'
    )

    person = {"@type": "Person", "name": site.name, "url": base + "/"}
    ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CreativeWork",
                "name": project.title,
                "headline": f"{project.title}: case study",
                "description": description,
                "url": url,
                "author": person,
                "genre": project.kind,
                "keywords": ", ".join(cs.stack),
                **({"image": image} if image else {}),
                **({"codeRepository": str(project.url)} if project.url and "github.com" in str(project.url) else {}),
                **({"workExample": [{"@type": "WebApplication", "name": project.title, "url": str(d.url)} for d in project.demos]} if project.demos else {}),
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": site.name, "item": base + "/"},
                    {"@type": "ListItem", "position": 2, "name": "Projects", "item": base + "/#work"},
                    {"@type": "ListItem", "position": 3, "name": project.title, "item": url},
                ],
            },
        ],
    }
    og_image = f'<meta property="og:image" content="{E(image)}" /><meta name="twitter:image" content="{E(image)}" />' if image else ""
    hero = ""
    if project.image:
        img = f'<img src="{E(project.image)}" alt="" width="1600" height="1000" />'
        if re.search(r"\.jpe?g$", project.image):  # public/projects keeps a WebP twin of every JPEG
            webp = re.sub(r"\.jpe?g$", "", project.image)
            img = f'<picture><source type="image/webp" srcset="{E(webp)}-800.webp 800w, {E(webp)}.webp 1600w" sizes="(min-width: 860px) 780px, 100vw" />{img}</picture>'
        hero = f"<figure>{img}</figure>"

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{E(title)}</title>
<meta name="description" content="{E(description)}" />
<link rel="canonical" href="{E(url)}" />
<meta name="color-scheme" content="light dark" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="{E(site.name)}" />
<meta property="og:title" content="{E(project.title)}: case study" />
<meta property="og:description" content="{E(description)}" />
<meta property="og:url" content="{E(url)}" />
<meta name="twitter:card" content="summary_large_image" />
{og_image}
<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<script>{THEME_SCRIPT}</script>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" />
<style>{STYLE}</style>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False).replace("<", chr(92) + "u003c")}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header>
  <a class="home" href="/">{E(site.name)}</a>
  <nav aria-label="Main"><a href="/#work">Work</a><a href="/#story">Story</a><a href="/#contact">Contact</a>{THEME_TOGGLE}</nav>
</header>
<main id="main">
  <p class="kicker">Case study · {E(project.kind)}</p>
  <h1>{E(project.title)}</h1>
  <p class="lede">{E(cs.lede)}</p>
  <div class="ctas">{"".join(ctas)}</div>
  {hero}
  {facts}
  {sections}
  {stack}
  {nxt}
</main>
<footer>© {E(site.name)}. More work at <a href="/">{E(base.removeprefix("https://"))}</a>.</footer>
<script>{TOGGLE_SCRIPT}</script>
</body>
</html>
"""


def _head(title: str, description: str, url: str, extra: str = "") -> str:
    """The shared <head> of the static pages: fonts, theme, styles and link-preview basics."""
    return f"""<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{E(title)}</title>
<meta name="description" content="{E(description)}" />
<link rel="canonical" href="{E(url)}" />
<meta name="color-scheme" content="light dark" />
{extra}
<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<script>{THEME_SCRIPT}</script>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" />
<style>{STYLE}{HIRE_STYLE}</style>"""


HIRE_STYLE = """
.hire .facts{grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}.hire .facts strong{font-size:28px}
.hire h3{font:600 22px/1.25 "Space Grotesk",sans-serif;letter-spacing:-.02em;margin:0 0 6px}
.cards{list-style:none;padding:0;margin:0;display:grid;gap:14px}
.cards>li{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:18px 20px}
.cards p{margin:0 0 10px;color:var(--mut);font-size:16px}
.cards p.updated{margin:-6px 0 8px;font:500 12px "IBM Plex Mono",monospace;letter-spacing:.06em;text-transform:uppercase}
.cards .figs{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 10px;font-size:14px;color:var(--mut)}
.cards .figs b{font:500 15px "IBM Plex Mono",monospace;color:var(--fg)}
.now{list-style:none;padding:0;margin:0}.now li{padding:10px 0;border-top:1px solid var(--line)}.now li:first-child{border-top:0}
.now small{display:block;font:500 13px "IBM Plex Mono",monospace;color:var(--mut)}
.creds{padding-left:22px;margin:0 0 16px}.creds li{margin-bottom:6px}
"""


def _current_roles(content: SiteContent) -> list[tuple[str, str, str]]:
    """(title, company, period) for every role still marked Present, newest title of each company."""
    out = []
    for r in content.experience:
        if "present" not in r.period.lower():
            continue
        title, period = (r.positions[0].title, r.positions[0].period) if r.positions else (r.title or "", r.period)
        out.append((title, r.company, period))
    return out


def render_hire(content: SiteContent) -> str:
    """A light one-page summary for recruiters at /hire/: role, pitch, resume and contact, the featured
    work with its key figures, current roles, core skills and credentials. Plain HTML, no 3D, no app."""
    site = content.site
    base = str(site.url).rstrip("/")
    url = f"{base}/hire/"
    role = site.role or site.title.split(" | ")[-1]
    title = f"{site.name}, {role} | Recruiter one-pager"
    description = site.pitch or f"{site.name}, {role}."
    linkedin = next((str(l.url) for l in content.links if "linkedin.com" in str(l.url)), None)

    ctas = []
    if site.resume_pdf or site.resume:
        ctas.append(f'<a class="btn" href="{E(site.resume_pdf or site.resume)}" download>Download resume (PDF)</a>' if site.resume_pdf else f'<a class="btn" href="{E(site.resume)}" download>Download resume</a>')
    if content.contact.email:
        ctas.append(f'<a href="mailto:{E(content.contact.email)}">Email me</a>')
    if linkedin:
        ctas.append(f'<a href="{E(linkedin)}">LinkedIn ↗</a>')
    ctas.append('<a href="/">Full portfolio</a>')

    facts = (
        '<ul class="facts" aria-label="At a glance">' + "".join(f"<li><strong>{E(s.value)}</strong><span>{E(s.label)}</span></li>" for s in content.stats) + "</ul>"
        if content.stats
        else ""
    )
    now = _current_roles(content)
    now_html = (
        '<section><h2>Right now</h2><ul class="now">' + "".join(f"<li><b>{E(t)}</b>, {E(c)}<small>{E(p)}</small></li>" for t, c, p in now) + "</ul></section>"
        if now
        else ""
    )
    featured = featured_projects(content.projects)
    cards = []
    for p in featured:
        figs = "".join(f"<span><b>{E(f.value)}</b> {E(f.label)}</span>" for f in (p.case_study.facts[:2] if p.case_study else []))
        links = []
        if p.case_study and p.slug:
            links.append(f'<a href="/work/{E(p.slug)}/">Read the case study</a>')
        if p.demos:
            links.append(f'<a href="{E(p.demos[0].url)}">{E(p.demos[0].label)}</a>')
        cards.append(
            f'<li><h3>{E(p.title)}</h3>'
            + (f'<p class="updated">Latest update <time datetime="{E(p.updated.isoformat())}">{E(_updated_label(p.updated))}</time></p>' if p.updated else "")
            + f'<p>{E(p.summary or p.description)}</p>'
            + (f'<div class="figs">{figs}</div>' if figs else "")
            + f'<div class="ctas" style="margin:0">{"".join(links)}</div></li>'
        )
    work_html = f'<section><h2>Featured work</h2><ul class="cards">{"".join(cards)}</ul></section>' if cards else ""
    skills_html = (
        '<section><h2>Core skills</h2><ul class="stack">' + "".join(f"<li>{E(s.name)}</li>" for s in content.core_skills) + "</ul></section>"
        if content.core_skills
        else ""
    )
    creds_html = "".join(
        f'<section><h2>{E(g.group)}</h2><ul class="creds">{"".join(f"<li>{E(i)}</li>" for i in g.items)}</ul></section>' for g in content.credentials
    )

    return f"""<!doctype html>
<html lang="en">
<head>
{_head(title, description, url)}
</head>
<body class="hire">
<a class="skip" href="#main">Skip to content</a>
<header>
  <a class="home" href="/">{E(site.name)}</a>
  <nav aria-label="Main"><a href="/#work">Work</a><a href="/#experience">Experience</a><a href="/#contact">Contact</a>{THEME_TOGGLE}</nav>
</header>
<main id="main">
  <p class="kicker">For recruiters and hiring managers</p>
  <h1>{E(site.name)}</h1>
  <p class="lede">{E(role)}</p>
  {f"<p>{E(site.pitch)}</p>" if site.pitch else ""}
  <div class="ctas">{"".join(ctas)}</div>
  {facts}
  {now_html}
  {work_html}
  {skills_html}
  {creds_html}
</main>
<footer>© {E(site.name)}. The full story, every role and every project at <a href="/">{E(base.removeprefix("https://"))}</a>.</footer>
<script>{TOGGLE_SCRIPT}</script>
</body>
</html>
"""


def case_study_pages(content: SiteContent) -> dict[str, str]:
    """slug -> HTML for every project with a case study, each linking to the next one."""
    projects = [p for p in content.projects if p.case_study and p.slug]
    return {p.slug: render_case_study(content, p, projects[(i + 1) % len(projects)] if len(projects) > 1 else None) for i, p in enumerate(projects)}


def sitemap_urls(content: SiteContent) -> list[str]:
    """The home page, the StrikeWorks page, every case study, and every demo or write-up hosted on this site.

    Only pages: a demo link to a stylesheet or a JSON file is useful to people but not to a search index.
    """
    base = str(content.site.url).rstrip("/")
    urls = [base + "/"] + [base + path for path in EXTRA_PAGES]
    for p in content.projects:
        if p.case_study and p.slug:
            urls.append(f"{base}/work/{p.slug}/")
    for p in content.projects:
        for link in [*(str(d.url) for d in p.demos), str(p.article_url) if p.article_url else None]:
            if link and link.startswith(base + "/") and is_page(link) and link not in urls:
                urls.append(link)
    return urls


# Pages built from this repository that no project links to.
EXTRA_PAGES = ["/strikeworks/", "/hire/"]


def is_page(url: str) -> bool:
    path = url.split("#", 1)[0].split("?", 1)[0]
    last = path.rsplit("/", 1)[-1]
    return last == "" or "." not in last or last.endswith(".html")


def llms_txt(content: SiteContent) -> str:
    """/llms.txt (llmstxt.org): a plain Markdown map of the site for AI assistants and their crawlers."""
    site, base = content.site, str(content.site.url).rstrip("/")
    bio = [" ".join(p.split()) for p in re.split(r"\n\s*\n", site.bio) if p.strip()]
    out = [f"# {site.name}", "", f"> {site.title}. {site.headline}", ""]
    out += [p + "\n" for p in bio]
    out += ["## Work", ""]
    for p in content.projects:
        url = f"{base}/work/{p.slug}/" if p.case_study and p.slug else next(
            (str(d.url) for d in p.demos), str(p.url) if p.url else None
        )
        text = " ".join((p.summary or p.description).split())
        out.append(f"- [{p.title}]({url}): {text}" if url else f"- {p.title}: {text}")
    out += ["", "## Experience", ""]
    for job in content.experience:
        titles = [job.title] if job.title else [x.title for x in job.positions]
        out.append(f"- {job.company}: {' / '.join(titles)} ({job.period})")
    out += ["", "## Links", ""]
    if site.resume_pdf:
        out.append(f"- [Resume (PDF)]({base}{site.resume_pdf})")
    out.append(f"- [StrikeWorks Studio]({base}/strikeworks/): my consultancy, now taking clients")
    out += [f"- [{link.label}]({link.url})" for link in content.links]
    return "\n".join(out) + "\n"


def sitemap_xml(content: SiteContent) -> str:
    rows = "".join(f"  <url><loc>{E(u)}</loc></url>\n" for u in sitemap_urls(content))
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows + "</urlset>\n"
